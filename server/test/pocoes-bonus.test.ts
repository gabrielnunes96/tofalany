import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { io as conectar, type Socket } from 'socket.io-client';
import type { CanalDto, EventosCliente, EventosServidor, LojaEstadoDto } from '@tofalando/shared';
import { bonusDoMomento, criarPontos, type Participante } from '../src/realtime/pontos.js';
import { compradoresGrupo, creditarVoz, estadoLoja } from '../src/dominio/loja.js';
import { lerConfig } from '../src/config.js';
import { appTeste, cadastrar } from './apoio.js';

type Cliente = Socket<EventosServidor, EventosCliente>;
let app: FastifyInstance | undefined;
const sockets: Cliente[] = [];
afterEach(async () => {
  for (const s of sockets.splice(0)) s.close();
  await app?.close();
  app = undefined;
});

const p = (usuarioId: number, canalVozId: number, extra: Partial<Participante> = {}): Participante => ({ usuarioId, canalVozId, surdo: false, emCarencia: false, ...extra });
const MIN = 60_000;
/** 3 pontos por minuto, como na VM. */
const cfg = lerConfig({ PONTOS_POR_MINUTO: '3' }).pontos;

describe('bônus do momento (RN-2, RN-5)', () => {
  it('transmitir só vale com jogo; mesmo jogo no mesmo canal é "juntos"', () => {
    const b = bonusDoMomento([
      p(1, 10, { transmitindo: true, jogo: 'Hades' }),
      p(2, 10, { jogo: 'Hades', surdo: true }),
      p(3, 10, { transmitindo: true }),
      p(4, 10, { jogo: 'Dota 2' }),
      p(5, 11, { jogo: 'Dota 2' }),
      p(6, 10, { jogo: 'Dota 2', emCarencia: true }),
    ]);
    expect(b.get(1)).toEqual({ transmissao: true, juntos: true });
    // CA-7: surda também joga junto (R-13).
    expect(b.get(2)).toEqual({ transmissao: false, juntos: true });
    // CA-2: transmitindo sem jogo.
    expect(b.get(3)).toEqual({ transmissao: false, juntos: false });
    // CA-8: jogos diferentes; o mesmo jogo em outro canal ou de quem está em carência não conta.
    expect(b.get(4)).toEqual({ transmissao: false, juntos: false });
    expect(b.get(5)).toEqual({ transmissao: false, juntos: false });
    expect(b.has(6)).toBe(false);
  });
});

/** Contador com relógio fixo, gravando de verdade no banco (creditarVoz): dono (1), ana (2), beto (3), caio (4). */
async function montar(falhar = { vezes: 0 }) {
  app = await appTeste();
  for (const nome of ['dono', 'ana', 'beto', 'caio']) await cadastrar(app, nome);
  const banco = app.banco;
  const relogio = { t: Date.UTC(2026, 11, 6, 22, 0) };
  let lista: Participante[] = [];
  const pontos = criarPontos({
    participantes: () => lista,
    minutoMs: MIN,
    bonus: cfg.bonus,
    grupos: () => ({ compradores: compradoresGrupo(banco), milesimos: cfg.pocoes.grupoMilesimos }),
    creditar: (u, minutos, mov, ctx) => {
      if (falhar.vezes > 0) {
        falhar.vezes--;
        throw new Error('banco indisponível');
      }
      return creditarVoz(banco, u, { minutos, ...ctx }, mov, cfg, relogio.t);
    },
    avisar: vi.fn(),
    registrarErro: vi.fn(),
    agora: () => relogio.t,
  });
  const saldo = (id: number) => estadoLoja(banco, id).saldo;
  /** Avança o relógio em minutos, conferindo a cada 15 s como o tique. */
  const passar = (minutos: number) => {
    for (let i = 0; i < minutos * 4; i++) {
      relogio.t += MIN / 4;
      pontos.atualizar();
    }
  };
  const definir = (l: Participante[]) => {
    lista = l;
    pontos.atualizar();
  };
  const dar = (u: number, tipo: 'impulso' | 'grupo', minutos: number) => banco.prepare('INSERT INTO pocoes_ativas VALUES (?, ?, ?, 0)').run(u, tipo, minutos);
  return { banco, relogio, pontos, saldo, passar, definir, dar };
}

describe('contador com bônus (relógio fixo, 3 pontos por minuto)', () => {
  it('CA-1: Ana transmitindo com jogo e Beto, 10 minutos → 45 e 30', async () => {
    const { saldo, passar, definir } = await montar();
    definir([p(2, 10, { transmitindo: true, jogo: 'Hades' }), p(3, 10)]);
    passar(10);
    expect([saldo(2), saldo(3)]).toEqual([45, 30]);
  });

  it('CA-2/CA-4: transmitir sem jogo (ou só ter a câmera) não dá bônus', async () => {
    const { saldo, passar, definir } = await montar();
    definir([p(2, 10, { transmitindo: true }), p(3, 10)]);
    passar(10);
    expect(saldo(2)).toBe(30);
  });

  it('CA-7/CA-8: mesmo jogo → 45 cada; jogos diferentes → 30 cada', async () => {
    const { saldo, passar, definir } = await montar();
    definir([p(2, 10, { jogo: 'Hades' }), p(3, 10, { jogo: 'Hades' })]);
    passar(10);
    expect([saldo(2), saldo(3)]).toEqual([45, 45]);
    definir([p(2, 10, { jogo: 'Hades' }), p(3, 10, { jogo: 'Dota 2' })]);
    passar(10);
    expect([saldo(2), saldo(3)]).toEqual([75, 75]);
  });

  it('CA-9: transmitindo Hades com Beto também em Hades → 60 e 45', async () => {
    const { saldo, passar, definir } = await montar();
    definir([p(2, 10, { transmitindo: true, jogo: 'Hades' }), p(3, 10, { jogo: 'Hades' })]);
    passar(10);
    expect([saldo(2), saldo(3)]).toEqual([60, 45]);
  });

  it('minuto inteiro: ligar a transmissão no segundo 59 não dá bônus naquele minuto, só no seguinte', async () => {
    const { relogio, pontos, saldo, definir, passar } = await montar();
    definir([p(2, 10, { jogo: 'Hades' }), p(3, 10)]);
    relogio.t += 59_000;
    definir([p(2, 10, { jogo: 'Hades', transmitindo: true }), p(3, 10)]);
    relogio.t += 1_000;
    pontos.atualizar();
    expect(saldo(2)).toBe(3);
    passar(1);
    expect(saldo(2)).toBe(3 + 4);
    // Parar no meio do minuto também tira o bônus desse minuto (a fração do 4,5 ficou guardada).
    relogio.t += 30_000;
    definir([p(2, 10, { jogo: 'Hades' }), p(3, 10)]);
    relogio.t += 30_000;
    pontos.atualizar();
    expect(saldo(2)).toBe(3 + 4.5 + 3 - 0.5);
  });

  it('falha ao gravar: os minutos acumulados voltam com o bônus que valeu neles', async () => {
    const falhar = { vezes: 0 };
    const { relogio, pontos, saldo, definir } = await montar(falhar);
    definir([p(2, 10, { transmitindo: true, jogo: 'Hades' })]);
    definir([p(2, 10, { transmitindo: true, jogo: 'Hades' }), p(3, 10)]);
    relogio.t += 60_000;
    falhar.vezes = 2;
    pontos.atualizar();
    expect(saldo(2)).toBe(0);
    relogio.t += 60_000;
    pontos.atualizar();
    expect(saldo(2)).toBe(9);
  });

  it('contexto vazio para quem não está ganhando (surdo): o painel não mostra bônus', async () => {
    const { pontos, definir } = await montar();
    definir([p(2, 10, { transmitindo: true, jogo: 'Hades', surdo: true }), p(3, 10)]);
    expect(pontos.contexto(2)).toEqual({ bonusAgora: { transmissao: false, juntos: false }, grupos: [] });
  });

  it('CA-16: poção de grupo da Ana → 45 para os três; Caio vai para outro canal e volta aos 30', async () => {
    const { saldo, passar, definir, dar } = await montar();
    dar(2, 'grupo', 120);
    definir([p(2, 10), p(3, 10), p(4, 10)]);
    passar(10);
    expect([saldo(2), saldo(3), saldo(4)]).toEqual([45, 45, 45]);
    definir([p(2, 10), p(3, 10), p(4, 11), p(1, 11)]);
    passar(10);
    expect([saldo(2), saldo(3), saldo(4)]).toEqual([90, 90, 75]);
  });

  it('R-11: com a compradora surda o grupo não vale para os outros (nem gasta)', async () => {
    const { banco, saldo, passar, definir, dar } = await montar();
    dar(2, 'grupo', 120);
    definir([p(2, 10, { surdo: true }), p(3, 10), p(4, 10)]);
    passar(10);
    expect([saldo(2), saldo(3), saldo(4)]).toEqual([0, 30, 30]);
    expect(banco.prepare('SELECT minutos_restantes FROM pocoes_ativas WHERE usuario_id = 2').get()).toEqual({ minutos_restantes: 120 });
  });

  it('CA-17: Beto com impulso no canal do grupo da Ana → 90 (vale o maior); as duas poções correm', async () => {
    const { banco, saldo, passar, definir, dar } = await montar();
    dar(2, 'grupo', 120);
    dar(3, 'impulso', 120);
    definir([p(2, 10), p(3, 10)]);
    passar(10);
    expect([saldo(2), saldo(3)]).toEqual([45, 90]);
    expect(banco.prepare('SELECT usuario_id, tipo, minutos_restantes FROM pocoes_ativas ORDER BY usuario_id').all()).toEqual([
      { usuario_id: 2, tipo: 'grupo', minutos_restantes: 110 },
      { usuario_id: 3, tipo: 'impulso', minutos_restantes: 110 },
    ]);
  });

  it('contexto: o que vale agora para a conta (painel)', async () => {
    const { pontos, definir, dar } = await montar();
    dar(2, 'grupo', 120);
    definir([p(2, 10, { transmitindo: true, jogo: 'Hades' }), p(3, 10, { jogo: 'Hades' })]);
    expect(pontos.contexto(2)).toEqual({ bonusAgora: { transmissao: true, juntos: true }, grupos: [] });
    expect(pontos.contexto(3)).toEqual({ bonusAgora: { transmissao: false, juntos: true }, grupos: [{ deId: 2, milesimos: 1500 }] });
    expect(pontos.contexto(99)).toEqual({ bonusAgora: { transmissao: false, juntos: false }, grupos: [] });
  });
});

describe('bônus no servidor de verdade (minuto de 200 ms)', () => {
  const MINUTO = 200;
  const pedir = (s: Cliente, evento: string, dados: unknown) =>
    new Promise<{ ok: boolean; erro?: string; valor?: unknown }>((r) => (s.emit as (e: string, d: unknown, ack: (x: never) => void) => void)(evento, dados, r));
  async function abrir(token: string): Promise<Cliente> {
    const s = conectar(`http://127.0.0.1:${(app!.server.address() as AddressInfo).port}`, { auth: { token }, transports: ['websocket'], reconnection: false, forceNew: true }) as Cliente;
    sockets.push(s);
    await new Promise((r) => s.once('ola', r));
    return s;
  }

  it('CA-3/CA-33: invisível, transmitindo com jogo, ganha +50%; o estado mostra o jogo e o bônus; sem recurso nenhum do app', async () => {
    app = await appTeste({ PONTOS_MINUTO_MS: String(MINUTO), PONTOS_TIQUE_MS: '20' });
    await app.listen({ port: 0, host: '127.0.0.1' });
    const tokens: string[] = [];
    for (const nome of ['dono', 'ana', 'beto']) tokens.push((await cadastrar(app, nome)).json().token as string);
    const [dono, ana, beto] = [await abrir(tokens[0]!), await abrir(tokens[1]!), await abrir(tokens[2]!)];
    const sala = ((await pedir(dono, 'canal:criar', { tipo: 'voz', nome: 'Sala' })).valor as CanalDto).id;
    const estados: LojaEstadoDto[] = [];
    ana.on('loja:estado', (e) => estados.push(e));
    ana.emit('presenca:escolher', { status: 'invisivel' });
    ana.emit('presenca:atividade', { atividade: { jogo: 'Hades' } });
    await vi.waitFor(() => expect(estados.at(-1)?.jogoDetectado).toBe(true), { timeout: 2000, interval: 10 });
    for (const s of [ana, beto]) await pedir(s, 'voz:estado', { canalVozId: sala, mudo: false, surdo: false, camera: false });
    expect((await pedir(ana, 'tela:pedir', { canalVozId: sala, qualidade: '720p30' })).ok).toBe(true);
    await vi.waitFor(() => expect(estados.at(-1)?.bonusAgora).toEqual({ transmissao: true, juntos: false }), { timeout: 2000, interval: 10 });
    // 1 ponto por minuto (padrão): com +50%, 3 minutos inteiros dão 4 ou mais; Beto, no mesmo tempo, menos.
    await vi.waitFor(() => expect(estadoLoja(app!.banco, 2).saldo).toBeGreaterThanOrEqual(6), { timeout: 5000, interval: 10 });
    expect(estadoLoja(app!.banco, 3).saldo).toBeLessThan(estadoLoja(app!.banco, 2).saldo);
    // Fechar o jogo tira o bônus e o jogo detectado do painel; parar a transmissão também tira.
    ana.emit('presenca:atividade', { atividade: null });
    await vi.waitFor(() => expect(estados.at(-1)?.jogoDetectado).toBe(false), { timeout: 2000, interval: 10 });
    await vi.waitFor(() => expect(estados.at(-1)?.bonusAgora).toBeUndefined(), { timeout: 2000, interval: 10 });
    await pedir(ana, 'tela:parar', { canalVozId: sala });
  });
});

describe('regras dos bônus no ola (explicar-bonus, T1)', () => {
  async function ola(ambiente: Record<string, string> = {}) {
    app = await appTeste(ambiente);
    await app.listen({ port: 0, host: '127.0.0.1' });
    const token = (await cadastrar(app, 'dono')).json().token as string;
    const s = conectar(`http://127.0.0.1:${(app.server.address() as AddressInfo).port}`, { auth: { token }, transports: ['websocket'], reconnection: false, forceNew: true }) as Cliente;
    sockets.push(s);
    return new Promise<Parameters<EventosServidor['ola']>[0]>((r) => s.once('ola', r));
  }

  it('CA-6 e CA-8: manda só os cinco números da configuração (padrão e alterado)', async () => {
    expect((await ola()).regrasBonus).toEqual({ transmissaoPct: 50, juntosPct: 50, sequenciaPctDia: 10, sequenciaMaxPct: 50, minutosDia: 10 });
    await app!.close();
    const mudado = await ola({ BONUS_SEQUENCIA_PCT_DIA: '5', BONUS_SEQUENCIA_MAX_PCT: '25', SEQUENCIA_MINUTOS_DIA: '15', POCAO_CAOS_FAIXA: '9999' });
    expect(mudado.regrasBonus).toEqual({ transmissaoPct: 50, juntosPct: 50, sequenciaPctDia: 5, sequenciaMaxPct: 25, minutosDia: 15 });
    expect(JSON.stringify(mudado.regrasBonus)).not.toContain('9999');
  });
});
