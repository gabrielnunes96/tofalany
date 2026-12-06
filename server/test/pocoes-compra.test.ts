import { afterEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type { CompraPocaoDto } from '@tofalando/shared';
import { comprarPocao, creditar, estadoLoja, extrato, sortearSeguro, type Sortear } from '../src/dominio/loja.js';
import { lerConfig } from '../src/config.js';
import { listarAuditoria } from '../src/dominio/auditoria.js';
import { appTeste, cadastrar } from './apoio.js';

let app: FastifyInstance | undefined;
afterEach(async () => {
  await app?.close();
  app = undefined;
});

const cfg = lerConfig({}).pontos;
const auth = (token: string) => ({ authorization: `Bearer ${token}` });
/** 06/12/2026 às 10:00 em Brasília. */
const HOJE = Date.UTC(2026, 11, 6, 13, 0);
const fixo =
  (...valores: number[]): Sortear =>
  () =>
    valores.shift() ?? 0;

/** dono (1, administrador da instalação) e ana (2) com `pontos`. */
async function preparar(pontos: number, extra: Record<string, string> = {}) {
  app = await appTeste(extra);
  const dono = (await cadastrar(app, 'dono')).json().token as string;
  const r = (await cadastrar(app, 'ana')).json();
  if (pontos > 0) creditar(app.banco, r.usuario.id, pontos, null);
  const banco = app.banco;
  return {
    banco,
    dono,
    ana: r.token as string,
    anaId: r.usuario.id as number,
    saldo: (id = 2) => estadoLoja(banco, id).saldo,
    pocoes: (id = 2) => banco.prepare('SELECT tipo, minutos_restantes FROM pocoes_ativas WHERE usuario_id = ?').all(id),
    escudo: (id = 2) => (banco.prepare('SELECT escudo FROM pontos_saldos WHERE usuario_id = ?').get(id) as { escudo: number }).escudo,
  };
}

const pocao = (token: string, tipo: string) => app!.inject({ method: 'POST', url: '/api/loja/pocao', headers: auth(token), payload: { tipo } });

describe('compra de poção (domínio)', () => {
  it('impulso por 600: 120 minutos; comprar de novo com 20 restantes → 140 (CA-15)', async () => {
    const { banco, saldo, pocoes } = await preparar(2000);
    expect(comprarPocao(banco, 2, 'impulso', cfg, { agora: HOJE })).toEqual({ valor: 600 });
    expect(saldo()).toBe(1400);
    expect(pocoes()).toEqual([{ tipo: 'impulso', minutos_restantes: 120 }]);
    banco.prepare('UPDATE pocoes_ativas SET minutos_restantes = 20').run();
    comprarPocao(banco, 2, 'impulso', cfg, { agora: HOJE });
    expect(pocoes()).toEqual([{ tipo: 'impulso', minutos_restantes: 140 }]);
    expect(extrato(banco, 2).filter((m) => m.tipo === 'compra').map((m) => [m.item, m.valor])).toEqual([
      ['pocao:impulso', -600],
      ['pocao:impulso', -600],
    ]);
  });

  it('grupo por 600: 120 minutos', async () => {
    const { banco, pocoes } = await preparar(600);
    comprarPocao(banco, 2, 'grupo', cfg, { agora: HOJE });
    expect(pocoes()).toEqual([{ tipo: 'grupo', minutos_restantes: 120 }]);
  });

  it('CA-18: 3.800 e o caos por 800 → saldo entre 1.000 e 5.000; o resultado é o que mudou', async () => {
    for (const [s, final] of [
      [-2000, 1000],
      [2000, 5000],
      [137, 3137],
    ] as const) {
      const { banco, saldo } = await preparar(3800);
      const r = comprarPocao(banco, 2, 'caos', cfg, { agora: HOJE, sortear: fixo(s) });
      expect(r).toEqual({ valor: 800, resultado: { valor: s }, sorteio: s });
      expect(saldo()).toBe(final);
      await app!.close();
    }
  });

  it('CA-19: 1.000, desconto de 800 e sorteio −1.500 → saldo 0 e o extrato mostra −200', async () => {
    const { banco, saldo } = await preparar(1000);
    expect(comprarPocao(banco, 2, 'caos', cfg, { agora: HOJE, sortear: fixo(-1500) }).resultado).toEqual({ valor: -200 });
    expect(saldo()).toBe(0);
    expect(extrato(banco, 2).slice(0, 2).map((m) => [m.tipo, m.item, m.valor])).toEqual([
      ['caos', null, -200],
      ['compra', 'pocao:caos', -800],
    ]);
  });

  it('CA-20: 10.000 sorteios reais ficam em [−2.000, 2.000]; compras de verdade nunca deixam o saldo negativo', async () => {
    const valores = Array.from({ length: 10_000 }, () => sortearSeguro(-cfg.pocoes.caosFaixa, cfg.pocoes.caosFaixa + 1));
    expect(Math.min(...valores)).toBeGreaterThanOrEqual(-2000);
    expect(Math.max(...valores)).toBeLessThanOrEqual(2000);
    // Os dois extremos aparecem (chance de falhar por acaso: desprezível).
    expect(valores.some((v) => v < -1900) && valores.some((v) => v > 1900)).toBe(true);
    const { banco } = await preparar(0);
    const semLimite = { ...cfg, pocoes: { ...cfg.pocoes, limiteDiaCaos: 100 } };
    // Saldo zerado pelo preço e o pior sorteio: a perda para no zero (e não é −0).
    creditar(banco, 2, 800, null, HOJE);
    expect(comprarPocao(banco, 2, 'caos', semLimite, { agora: HOJE, sortear: fixo(-2000) }).resultado).toEqual({ valor: 0 });
    expect(estadoLoja(banco, 2).saldo).toBe(0);
    // Compras com o sorteio real: o saldo nunca passa de saldo + faixa nem fica negativo.
    for (let i = 1; i <= 300; i++) {
      creditar(banco, 2, 1500, null, HOJE);
      const antes = estadoLoja(banco, 2).saldo;
      comprarPocao(banco, 2, 'caos', semLimite, { agora: HOJE + i * 27 * 60 * 60_000 });
      const depois = estadoLoja(banco, 2).saldo;
      expect(depois).toBeGreaterThanOrEqual(0);
      expect(depois).toBeLessThanOrEqual(antes - 800 + 2000);
    }
  });

  it('CA-21: uma poção do caos por dia de Brasília; 23:50 recusa sem cobrar, 00:05 libera', async () => {
    const { banco, saldo } = await preparar(5000);
    comprarPocao(banco, 2, 'caos', cfg, { agora: HOJE, sortear: fixo(0) });
    const as2350 = Date.UTC(2026, 11, 7, 2, 50);
    expect(() => comprarPocao(banco, 2, 'caos', cfg, { agora: as2350, sortear: fixo(0) })).toThrow(expect.objectContaining({ codigo: 'limite_diario' }));
    expect(saldo()).toBe(4200);
    comprarPocao(banco, 2, 'caos', cfg, { agora: Date.UTC(2026, 11, 7, 3, 5), sortear: fixo(0) });
    expect(saldo()).toBe(3400);
  });

  it('CA-23: com escudo e sorteio negativo, só o preço sai e o escudo some', async () => {
    const { banco, saldo, escudo } = await preparar(3000);
    comprarPocao(banco, 2, 'escudo', cfg, { agora: HOJE });
    expect([saldo(), escudo()]).toEqual([2500, 1]);
    expect(comprarPocao(banco, 2, 'caos', cfg, { agora: HOJE, sortear: fixo(-1800) }).resultado).toEqual({ valor: 0, escudoProtegeu: true });
    expect([saldo(), escudo()]).toEqual([1700, 0]);
    expect(extrato(banco, 2)[0]).toMatchObject({ tipo: 'caos', valor: 0, escudo: true });
  });

  it('CA-24: com escudo e sorteio positivo, ganha e o escudo é gasto', async () => {
    const { banco, saldo, escudo } = await preparar(3000);
    comprarPocao(banco, 2, 'escudo', cfg, { agora: HOJE });
    expect(comprarPocao(banco, 2, 'caos', cfg, { agora: HOJE, sortear: fixo(900) }).resultado).toEqual({ valor: 900 });
    expect([saldo(), escudo()]).toEqual([2600, 0]);
  });

  it('CA-25: com um escudo guardado, outro é recusado sem cobrar; sem saldo, saldo_insuficiente', async () => {
    const { banco, saldo } = await preparar(1200);
    comprarPocao(banco, 2, 'escudo', cfg, { agora: HOJE });
    expect(() => comprarPocao(banco, 2, 'escudo', cfg, { agora: HOJE })).toThrow(expect.objectContaining({ codigo: 'escudo_guardado' }));
    expect(saldo()).toBe(700);
    expect(() => comprarPocao(banco, 2, 'caos', cfg, { agora: HOJE })).toThrow(expect.objectContaining({ codigo: 'saldo_insuficiente' }));
    expect(saldo()).toBe(700);
  });

  it('sem saldo nenhum (sem linha de saldo), a compra é recusada', async () => {
    const { banco } = await preparar(0);
    expect(() => comprarPocao(banco, 2, 'escudo', cfg, { agora: HOJE })).toThrow(expect.objectContaining({ codigo: 'saldo_insuficiente' }));
    expect(() => comprarPocao(banco, 2, 'caos', cfg, { agora: HOJE })).toThrow(expect.objectContaining({ codigo: 'saldo_insuficiente' }));
  });
});

describe('POST /api/loja/pocao', () => {
  it('CA-30: o administrador da instalação compra o impulso e paga 600', async () => {
    const { dono, saldo, pocoes } = await preparar(0);
    creditar(app!.banco, 1, 600, null);
    const r = await pocao(dono, 'impulso');
    expect(r.statusCode).toBe(200);
    expect(saldo(1)).toBe(0);
    expect(pocoes(1)).toEqual([{ tipo: 'impulso', minutos_restantes: 120 }]);
    expect((r.json() as CompraPocaoDto).estado.pocoes).toEqual([{ tipo: 'impulso', multiplicador: 3, minutosRestantes: 120 }]);
  });

  it('CA-18/CA-22: caos pela rota mostra só o resultado; a segunda no mesmo dia é 409 (duas chamadas juntas: só uma passa)', async () => {
    const { ana, saldo } = await preparar(5000);
    const [a, b] = await Promise.all([pocao(ana, 'caos'), pocao(ana, 'caos')]);
    const codigos = [a.statusCode, b.statusCode].sort();
    expect(codigos).toEqual([200, 409]);
    const ok = (a.statusCode === 200 ? a : b).json() as CompraPocaoDto;
    const recusa = (a.statusCode === 409 ? a : b).json();
    expect(recusa.codigo ?? recusa.erro).toBeDefined();
    expect(JSON.stringify(recusa)).toContain('limite_diario');
    expect(Object.keys(ok.resultado!)).toEqual(['valor']);
    expect(ok.estado.saldo).toBe(saldo());
    expect(saldo()).toBe(4200 + ok.resultado!.valor);
    expect(ok.estado.bloqueiosHoje).toEqual({ caos: true });
    // Nada na resposta fala da faixa.
    expect(Object.keys(ok).sort()).toEqual(['estado', 'resultado']);
    expect(JSON.stringify(Object.keys(ok.estado))).not.toMatch(/faixa/i);
  });

  it('CA-31: preço e faixa da configuração valem sem atualizar o app', async () => {
    const { ana, saldo } = await preparar(5000, { PRECO_POCAO_CAOS: '1000', POCAO_CAOS_FAIXA: '3' });
    const r = (await pocao(ana, 'caos')).json() as CompraPocaoDto;
    expect(Math.abs(r.resultado!.valor)).toBeLessThanOrEqual(3);
    expect(saldo()).toBe(4000 + r.resultado!.valor);
    expect((await app!.inject({ method: 'GET', url: '/api/loja', headers: auth(ana) })).json().precos.pocoes.caos).toBe(1000);
  });

  it('tipo fora da lista → 400; sem sessão → 401; a compra vai para a auditoria', async () => {
    const { ana } = await preparar(1000);
    expect((await pocao(ana, 'pocao-magica')).statusCode).toBe(400);
    expect((await app!.inject({ method: 'POST', url: '/api/loja/pocao', payload: { tipo: 'caos' } })).statusCode).toBe(401);
    await pocao(ana, 'escudo');
    expect(listarAuditoria(app!.banco).registros.find((r) => r.tipo === 'loja_compra')?.detalhes).toMatchObject({ item: 'poção escudo', pontos: 500 });
  });
});
