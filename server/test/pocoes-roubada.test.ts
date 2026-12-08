import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { io as conectar, type Socket } from 'socket.io-client';
import type { CanalDto, CompraPocaoDto, EventosCliente, EventosServidor, LojaEstadoDto } from '@tofalando/shared';
import { comprarRoubada, creditar, estadoLoja, extrato, sortearRoubo, sortearSeguro, type Sortear } from '../src/dominio/loja.js';
import { lerConfig } from '../src/config.js';
import { listarAuditoria } from '../src/dominio/auditoria.js';
import { appTeste, cadastrar } from './apoio.js';

type Cliente = Socket<EventosServidor, EventosCliente>;
let app: FastifyInstance | undefined;
const sockets: Cliente[] = [];
afterEach(async () => {
  for (const s of sockets.splice(0)) s.close();
  await app?.close();
  app = undefined;
});

const cfg = lerConfig({}).pontos;
const HOJE = Date.UTC(2026, 11, 6, 13, 0);
const fixo =
  (...valores: number[]): Sortear =>
  () =>
    valores.shift() ?? 0;
const saldo = (id: number) => estadoLoja(app!.banco, id).saldo;

/** dono (1), ana (2), beto (3) e caio (4); ana com 1.000 pontos. */
async function preparar() {
  app = await appTeste({ CARENCIA_OFFLINE_MS: '5000' });
  const tokens: Record<string, string> = {};
  for (const nome of ['dono', 'ana', 'beto', 'caio']) tokens[nome] = (await cadastrar(app, nome)).json().token as string;
  creditar(app.banco, 2, 1000, null);
  return tokens;
}

describe('poção roubada (domínio)', () => {
  it('CA-26: Beto com 300 → o valor sorteado sai dele e entra na Ana, com 3 linhas no extrato', async () => {
    await preparar();
    creditar(app!.banco, 3, 300, null);
    const r = comprarRoubada(app!.banco, 2, [3], cfg, { agora: HOJE, sortear: fixo(0, 999, 230) });
    expect(r).toEqual({ valor: 400, resultado: { valor: 230, vitima: { id: 3, nome: 'beto' } } });
    expect([saldo(2), saldo(3)]).toEqual([1000 - 400 + 230, 70]);
    expect(extrato(app!.banco, 2).slice(0, 2).map((m) => [m.tipo, m.item, m.valor, m.nomeOutraPessoa])).toEqual([
      ['roubo', null, 230, 'beto'],
      ['compra', 'pocao:roubada', -400, undefined],
    ]);
    expect(extrato(app!.banco, 3)[0]).toMatchObject({ tipo: 'roubo', valor: -230, nomeOutraPessoa: 'ana' });
  });

  it('o roubo nunca passa do saldo da vítima; vítima zerada é roubo de 0 (registrado)', async () => {
    await preparar();
    creditar(app!.banco, 3, 120, null);
    expect(comprarRoubada(app!.banco, 2, [3], cfg, { agora: HOJE, sortear: fixo(0, 999, 500) }).resultado.valor).toBe(120);
    expect(saldo(3)).toBe(0);
    expect(comprarRoubada(app!.banco, 2, [4], cfg, { agora: HOJE + 24 * 60 * 60_000, sortear: fixo(0, 999, 500) }).resultado).toEqual({ valor: 0, vitima: { id: 4, nome: 'caio' } });
    expect(extrato(app!.banco, 4)[0]).toMatchObject({ tipo: 'roubo', valor: 0, nomeOutraPessoa: 'ana' });
  });

  it('a vítima sai da lista com chance igual; o comprador nunca é a vítima', async () => {
    await preparar();
    creditar(app!.banco, 2, 100_000, null);
    const vistos = new Set<number>();
    const semLimite = { ...cfg, pocoes: { ...cfg.pocoes, limiteDiaRoubada: 100 } };
    for (let i = 0; i < 60; i++) vistos.add(comprarRoubada(app!.banco, 2, [2, 3, 4], semLimite, { agora: HOJE }).resultado.vitima.id);
    expect([...vistos].sort()).toEqual([3, 4]);
  });

  it('CA-27/CA-28: sem ninguém para roubar ou já usada hoje → recusada sem cobrar', async () => {
    await preparar();
    expect(() => comprarRoubada(app!.banco, 2, [], cfg, { agora: HOJE })).toThrow(expect.objectContaining({ codigo: 'sem_vitima' }));
    expect(() => comprarRoubada(app!.banco, 2, [2], cfg, { agora: HOJE })).toThrow(expect.objectContaining({ codigo: 'sem_vitima' }));
    expect(saldo(2)).toBe(1000);
    comprarRoubada(app!.banco, 2, [3], cfg, { agora: HOJE, sortear: fixo(0, 999, 0) });
    expect(() => comprarRoubada(app!.banco, 2, [3], cfg, { agora: HOJE + 60_000 })).toThrow(expect.objectContaining({ codigo: 'limite_diario', message: 'Você já usou a Poção do Larápio hoje.' }));
    expect(saldo(2)).toBe(600);
  });
});

describe('prêmio raro do Larápio (larapio-premio-raro, T1)', () => {
  /** Um sorteio que devolve o mínimo ou o máximo pedido, e o prêmio (0) ou não (999). */
  const extremo = (premio: boolean, ponta: 'min' | 'max'): Sortear => {
    let primeiro = true;
    return (min, max) => {
      if (primeiro) {
        primeiro = false;
        return premio ? 0 : 999;
      }
      return ponta === 'min' ? min : max - 1;
    };
  };

  it('CA-1: o comum vai de 200 a 1.000, com os dois extremos', () => {
    expect(sortearRoubo(cfg.pocoes, extremo(false, 'min'))).toEqual({ valor: 200, premio: false });
    expect(sortearRoubo(cfg.pocoes, extremo(false, 'max'))).toEqual({ valor: 1000, premio: false });
  });

  it('CA-3: em 100.000 sorteios reais, o prêmio sai perto de 0,1% e o comum nunca sai da faixa', () => {
    let premios = 0;
    for (let i = 0; i < 100_000; i++) {
      const r = sortearRoubo(cfg.pocoes, sortearSeguro);
      if (r.premio) {
        premios++;
        expect(r.valor).toBe(6000);
      } else if (r.valor < 200 || r.valor > 1000) throw new Error(`fora da faixa: ${r.valor}`);
    }
    expect(premios).toBeGreaterThanOrEqual(50);
    expect(premios).toBeLessThanOrEqual(150);
  });

  it('CA-5: outra configuração (100 a 300, prêmio 2.000 com 10 por mil)', () => {
    const outra = lerConfig({ POCAO_ROUBADA_MIN: '100', POCAO_ROUBADA_MAX: '300', POCAO_ROUBADA_PREMIO: '2000', POCAO_ROUBADA_PREMIO_POR_MIL: '10' }).pontos.pocoes;
    expect(sortearRoubo(outra, () => 9)).toEqual({ valor: 2000, premio: true });
    expect(sortearRoubo(outra, extremo(false, 'min'))).toEqual({ valor: 100, premio: false });
    expect(sortearRoubo(outra, extremo(false, 'max'))).toEqual({ valor: 300, premio: false });
    // Chance zero: o prêmio nunca sai.
    expect(sortearRoubo(lerConfig({ POCAO_ROUBADA_PREMIO_POR_MIL: '0' }).pontos.pocoes, () => 0).premio).toBe(false);
  });

  it('CA-6: configuração inválida não sobe, dizendo qual', () => {
    expect(() => lerConfig({ POCAO_ROUBADA_MIN: '900', POCAO_ROUBADA_MAX: '800' })).toThrow(/POCAO_ROUBADA_MIN \(900\) não pode ser maior que POCAO_ROUBADA_MAX \(800\)/);
    expect(() => lerConfig({ POCAO_ROUBADA_PREMIO_POR_MIL: '1001' })).toThrow(/POCAO_ROUBADA_PREMIO_POR_MIL/);
  });

  it('CA-2: prêmio com a vítima com 10.000: leva 6.000 e o resultado vem marcado', async () => {
    await preparar();
    creditar(app!.banco, 3, 10_000, null);
    const r = comprarRoubada(app!.banco, 2, [3], cfg, { agora: HOJE, sortear: fixo(0, 0) });
    expect(r.resultado).toEqual({ valor: 6000, vitima: { id: 3, nome: 'beto' }, premio: true });
    expect([saldo(2), saldo(3)]).toEqual([1000 - 400 + 6000, 4000]);
  });

  it('CA-4 e CA-9: vítima com 150 perde 150 (prêmio ou comum); vítima zerada no prêmio não marca', async () => {
    await preparar();
    creditar(app!.banco, 3, 150, null);
    expect(comprarRoubada(app!.banco, 2, [3], cfg, { agora: HOJE, sortear: fixo(0, 999, 800) }).resultado).toEqual({ valor: 150, vitima: { id: 3, nome: 'beto' } });
    expect(saldo(3)).toBe(0);
    creditar(app!.banco, 4, 150, null);
    expect(comprarRoubada(app!.banco, 2, [4], cfg, { agora: HOJE + 24 * 60 * 60_000, sortear: fixo(0, 0) }).resultado).toEqual({ valor: 150, vitima: { id: 4, nome: 'caio' }, premio: true });
    expect(comprarRoubada(app!.banco, 2, [3], cfg, { agora: HOJE + 2 * 24 * 60 * 60_000, sortear: fixo(0, 0) }).resultado).toEqual({ valor: 0, vitima: { id: 3, nome: 'beto' } });
  });

  it('CA-10: roubo comum não vem marcado', async () => {
    await preparar();
    creditar(app!.banco, 3, 5000, null);
    expect(comprarRoubada(app!.banco, 2, [3], cfg, { agora: HOJE, sortear: fixo(0, 999, 640) }).resultado).toEqual({ valor: 640, vitima: { id: 3, nome: 'beto' } });
  });
});

describe('poção roubada (servidor de verdade)', () => {
  const pedir = (s: Cliente, evento: string, dados: unknown) =>
    new Promise<{ ok: boolean; erro?: string; valor?: unknown }>((r) => (s.emit as (e: string, d: unknown, ack: (x: never) => void) => void)(evento, dados, r));
  const naVoz = (s: Cliente, canalVozId: number | null) => pedir(s, 'voz:estado', { canalVozId, mudo: false, surdo: true, camera: false });
  async function abrir(token: string): Promise<Cliente> {
    if (!app!.server.listening) await app!.listen({ port: 0, host: '127.0.0.1' });
    const s = conectar(`http://127.0.0.1:${(app!.server.address() as AddressInfo).port}`, { auth: { token }, transports: ['websocket'], reconnection: false, forceNew: true }) as Cliente;
    sockets.push(s);
    await new Promise((r) => s.once('ola', r));
    return s;
  }
  const roubar = (token: string) => app!.inject({ method: 'POST', url: '/api/loja/pocao', headers: { authorization: `Bearer ${token}` }, payload: { tipo: 'roubada' } });

  it('CA-26: Ana rouba Beto (surdo, no mesmo canal); Beto recebe o aviso; Caio, em outro canal, nunca é sorteado', async () => {
    const tokens = await preparar();
    creditar(app!.banco, 3, 300, null);
    creditar(app!.banco, 4, 300, null);
    const dono = await abrir(tokens.dono!);
    const [ana, beto, caio] = [await abrir(tokens.ana!), await abrir(tokens.beto!), await abrir(tokens.caio!)];
    const sala = ((await pedir(dono, 'canal:criar', { tipo: 'voz', nome: 'Sala' })).valor as CanalDto).id;
    const outra = ((await pedir(dono, 'canal:criar', { tipo: 'voz', nome: 'Outra' })).valor as CanalDto).id;
    await naVoz(ana, sala);
    await naVoz(beto, sala);
    await naVoz(caio, outra);
    const aviso = new Promise((r) => beto.once('pontos:roubado', r));
    const estadosAna: LojaEstadoDto[] = [];
    const estadosBeto: LojaEstadoDto[] = [];
    ana.on('loja:estado', (e) => estadosAna.push(e));
    beto.on('loja:estado', (e) => estadosBeto.push(e));
    const r = await roubar(tokens.ana!);
    expect(r.statusCode).toBe(200);
    const corpo = r.json() as CompraPocaoDto;
    expect(corpo.resultado?.vitima).toEqual({ id: 3, nome: 'beto' });
    const valor = corpo.resultado!.valor;
    expect(valor).toBeGreaterThanOrEqual(0);
    expect(valor).toBeLessThanOrEqual(300);
    // Com 1 chance em mil sai o prêmio raro (marcado); o resto do aviso é igual.
    expect(await aviso).toMatchObject({ deId: 2, deNome: 'ana', valor });
    expect([saldo(2), saldo(3), saldo(4)]).toEqual([600 + valor, 300 - valor, 300]);
    expect(corpo.estado.bloqueiosHoje).toEqual({ roubada: true });
    const registro = listarAuditoria(app!.banco).registros.find((x) => x.tipo === 'pontos_roubo');
    expect(registro?.detalhes).toMatchObject({ pontos: valor });
    expect(JSON.stringify(registro)).toContain('beto');
    // O estado novo chega aos dois.
    await vi.waitFor(() => expect(estadosAna.at(-1)).toMatchObject({ saldo: 600 + valor, bloqueiosHoje: { roubada: true } }));
    await vi.waitFor(() => expect(estadosBeto.at(-1)?.saldo).toBe(300 - valor));
    expect(estadosBeto.length).toBeGreaterThan(0);
  });

  it('CA-27: sozinha no canal (ou fora da voz) → 409 sem cobrar', async () => {
    const tokens = await preparar();
    const dono = await abrir(tokens.dono!);
    const ana = await abrir(tokens.ana!);
    expect((await roubar(tokens.ana!)).json()).toMatchObject({ erro: 'sem_vitima' });
    expect(saldo(2)).toBe(1000);
    const sala = ((await pedir(dono, 'canal:criar', { tipo: 'voz', nome: 'Sala' })).valor as CanalDto).id;
    await naVoz(ana, sala);
    const r = await roubar(tokens.ana!);
    expect(r.statusCode).toBe(409);
    expect(saldo(2)).toBe(1000);
  });

  it('quem caiu (em carência) não é sorteado; na sala de AFK não se rouba', async () => {
    const tokens = await preparar();
    const dono = await abrir(tokens.dono!);
    const [ana, beto] = [await abrir(tokens.ana!), await abrir(tokens.beto!)];
    const sala = ((await pedir(dono, 'canal:criar', { tipo: 'voz', nome: 'Sala' })).valor as CanalDto).id;
    await naVoz(ana, sala);
    await naVoz(beto, sala);
    beto.close();
    await vi.waitFor(() => expect(app!.tempoReal.voz.participantes().find((p) => p.usuarioId === 3)?.emCarencia).toBe(true));
    expect((await roubar(tokens.ana!)).json()).toMatchObject({ erro: 'sem_vitima' });
    expect(saldo(2)).toBe(1000);
    // Na sala de AFK, com outra pessoa lá: recusado sem cobrar.
    const caio = await abrir(tokens.caio!);
    app!.banco.prepare('UPDATE comunidades SET afk_canal_id = ? WHERE id = 1').run(sala);
    await naVoz(caio, sala);
    expect((await roubar(tokens.ana!)).json()).toMatchObject({ erro: 'sem_vitima' });
    expect(saldo(2)).toBe(1000);
  });
});
