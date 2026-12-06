import { afterEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { creditarVoz, estadoLoja, extrato, sequencia, type LinhaSequencia } from '../src/dominio/loja.js';
import { lerConfig } from '../src/config.js';
import { appTeste, cadastrar } from './apoio.js';

let app: FastifyInstance | undefined;
afterEach(async () => {
  await app?.close();
  app = undefined;
});

/** 3 pontos por minuto, como na VM. */
const cfg = lerConfig({ PONTOS_POR_MINUTO: '3' }).pontos;
/** 06/12/2026 às 20:00 em Brasília (23:00Z). */
const DIA = 24 * 60 * 60 * 1000;
const HOJE = Date.UTC(2026, 11, 6, 23, 0);
const vazia: LinhaSequencia = { seq_dias: 0, seq_ultimo_dia: null, dia_atual: null, minutos_dia: 0 };

async function preparar() {
  app = await appTeste();
  await cadastrar(app, 'dono');
  const ana = (await cadastrar(app, 'ana')).json().usuario.id as number;
  const banco = app.banco;
  const saldo = () => estadoLoja(banco, ana).saldo;
  const linha = () => banco.prepare('SELECT * FROM pontos_saldos WHERE usuario_id = ?').get(ana) as Record<string, unknown>;
  const pocoes = () => banco.prepare('SELECT tipo, minutos_restantes FROM pocoes_ativas WHERE usuario_id = ? ORDER BY tipo').all(ana);
  const dar = (tipo: 'impulso' | 'grupo', minutos: number) => banco.prepare('INSERT INTO pocoes_ativas VALUES (?, ?, ?, 0)').run(ana, tipo, minutos);
  const voz = (minutos: number, agora = HOJE, extra: { bonusPct?: number; grupoMilesimos?: number } = {}) =>
    creditarVoz(banco, ana, { minutos, bonusPct: extra.bonusPct ?? 0, grupoMilesimos: extra.grupoMilesimos ?? 1000 }, null, cfg, agora);
  return { banco, ana, saldo, linha, pocoes, dar, voz };
}

describe('sequência diária (RN-6, RN-7)', () => {
  const b = cfg.bonus;
  it('CA-10: com os 3 dias anteriores contados, o 4º dia ganha +30% desde o primeiro minuto', () => {
    const l: LinhaSequencia = { seq_dias: 3, seq_ultimo_dia: '2026-12-05', dia_atual: '2026-12-05', minutos_dia: 40 };
    const r = sequencia(l, '2026-12-06', 1, b);
    expect(r.bonusPct).toBe(30);
    expect(r.linha).toEqual({ seq_dias: 3, seq_ultimo_dia: '2026-12-05', dia_atual: '2026-12-06', minutos_dia: 1 });
    // No 10º minuto de hoje, o dia entra na sequência (4 dias); o bônus de hoje continua +30%.
    const dez = sequencia({ ...r.linha, minutos_dia: 9 }, '2026-12-06', 1, b);
    expect(dez).toMatchObject({ bonusPct: 30, dias: 4, linha: { seq_dias: 4, seq_ultimo_dia: '2026-12-06', minutos_dia: 10 } });
    expect(sequencia(dez.linha, '2026-12-06', 5, b)).toMatchObject({ bonusPct: 30, dias: 4, linha: { seq_dias: 4, minutos_dia: 15 } });
  });

  it('CA-11: do 6º dia em diante o bônus para em +50%', () => {
    expect(sequencia({ seq_dias: 7, seq_ultimo_dia: '2026-12-05', dia_atual: '2026-12-05', minutos_dia: 30 }, '2026-12-06', 1, b).bonusPct).toBe(50);
    expect(sequencia({ seq_dias: 5, seq_ultimo_dia: '2026-12-05', dia_atual: '2026-12-05', minutos_dia: 30 }, '2026-12-06', 1, b).bonusPct).toBe(50);
    expect(sequencia({ seq_dias: 4, seq_ultimo_dia: '2026-12-05', dia_atual: '2026-12-05', minutos_dia: 30 }, '2026-12-06', 1, b).bonusPct).toBe(40);
  });

  it('CA-12: um dia com só 9 minutos não entra; no dia seguinte a sequência recomeçou', () => {
    const noveMin = sequencia({ seq_dias: 5, seq_ultimo_dia: '2026-12-04', dia_atual: '2026-12-04', minutos_dia: 30 }, '2026-12-05', 9, b);
    expect(noveMin).toMatchObject({ bonusPct: 50, dias: 5, linha: { seq_dias: 5, seq_ultimo_dia: '2026-12-04', minutos_dia: 9 } });
    expect(sequencia(noveMin.linha, '2026-12-06', 1, b)).toMatchObject({ bonusPct: 0, dias: 0 });
    expect(sequencia(vazia, '2026-12-06', 10, b)).toMatchObject({ bonusPct: 0, dias: 1, linha: { seq_dias: 1, seq_ultimo_dia: '2026-12-06' } });
  });
});

describe('crédito de voz (creditarVoz)', () => {
  it('ganho base: 3 por minuto, numa linha de ganho por sessão', async () => {
    const { banco, ana, saldo } = await preparar();
    const id = creditarVoz(banco, ana, { minutos: 2, bonusPct: 0, grupoMilesimos: 1000 }, null, cfg, HOJE);
    expect(creditarVoz(banco, ana, { minutos: 1, bonusPct: 0, grupoMilesimos: 1000 }, id, cfg, HOJE + 60_000)).toBe(id);
    expect(creditarVoz(banco, ana, { minutos: 0, bonusPct: 0, grupoMilesimos: 1000 }, id, cfg, HOJE)).toBe(id);
    expect(saldo()).toBe(9);
    expect(extrato(banco, ana).map((m) => [m.tipo, m.valor])).toEqual([['ganho', 9]]);
  });

  it('CA-10: 10 minutos em cada um dos 3 dias anteriores; 10 minutos no 4º dia rendem 39', async () => {
    const { saldo, voz } = await preparar();
    for (let d = 3; d >= 1; d--) voz(10, HOJE - d * DIA);
    const antes = saldo();
    expect(antes).toBe(30 + 33 + 36);
    voz(10);
    expect(saldo() - antes).toBe(39);
  });

  it('CA-12: com só 9 minutos ontem, hoje não há bônus de sequência', async () => {
    const { saldo, voz } = await preparar();
    voz(10, HOJE - 2 * DIA);
    voz(9, HOJE - DIA);
    const antes = saldo();
    voz(10);
    expect(saldo() - antes).toBe(30);
  });

  it('CA-13: 4,5 por minuto → 1 minuto sobe 4 e guarda meio ponto; o 2º sobe 5', async () => {
    const { saldo, linha, voz } = await preparar();
    voz(1, HOJE, { bonusPct: 50 });
    expect(saldo()).toBe(4);
    expect(linha().fracao_milesimos).toBe(500);
    voz(1, HOJE, { bonusPct: 50 });
    expect(saldo()).toBe(9);
    expect(linha().fracao_milesimos).toBe(0);
    // Os 2 minutos numa chamada só dão o mesmo.
    voz(2, HOJE, { bonusPct: 50 });
    expect(saldo()).toBe(18);
  });

  it('CA-11: com 8 dias seguidos, 10 minutos rendem 45 (teto de +50%)', async () => {
    const { saldo, voz } = await preparar();
    for (let d = 7; d >= 1; d--) voz(10, HOJE - d * DIA);
    const antes = saldo();
    voz(10);
    expect(saldo() - antes).toBe(45);
  });

  it('a fração não se perde entre sessões: duas sessões de 1,5 somam 3', async () => {
    const { banco, ana, saldo, linha } = await preparar();
    const um = lerConfig({ PONTOS_POR_MINUTO: '1' }).pontos;
    creditarVoz(banco, ana, { minutos: 1, bonusPct: 50, grupoMilesimos: 1000 }, null, um, HOJE);
    expect(saldo()).toBe(1);
    expect(linha().fracao_milesimos).toBe(500);
    creditarVoz(banco, ana, { minutos: 1, bonusPct: 50, grupoMilesimos: 1000 }, null, um, HOJE + 60 * 60_000);
    expect(saldo()).toBe(3);
    expect(linha().fracao_milesimos).toBe(0);
    expect(extrato(banco, ana).map((m) => m.valor)).toEqual([2, 1]);
  });

  it('CA-14: o impulso triplica 120 minutos válidos; o tempo fora da voz não gasta; depois volta ao normal', async () => {
    const { saldo, pocoes, dar, voz } = await preparar();
    dar('impulso', 120);
    voz(60);
    expect(saldo()).toBe(540);
    expect(pocoes()).toEqual([{ tipo: 'impulso', minutos_restantes: 60 }]);
    // Sem crédito (fora da voz) a poção não gasta: o próximo crédito, horas depois, usa os 60 minutos restantes.
    voz(60, HOJE + 2 * 60 * 60_000);
    expect(saldo()).toBe(1080);
    expect(pocoes()).toEqual([]);
    voz(1, HOJE + 3 * 60 * 60_000);
    expect(saldo()).toBe(1083);
  });

  it('o impulso que acaba no meio do crédito só multiplica os minutos que restavam', async () => {
    const { saldo, pocoes, dar, voz } = await preparar();
    dar('impulso', 1);
    voz(2);
    expect(saldo()).toBe(9 + 3);
    expect(pocoes()).toEqual([]);
  });

  it('RN-11: impulso e grupo próprios → vale o ×3, e as duas correm', async () => {
    const { saldo, pocoes, dar, voz } = await preparar();
    dar('impulso', 30);
    dar('grupo', 50);
    voz(10);
    expect(saldo()).toBe(90);
    expect(pocoes()).toEqual([
      { tipo: 'grupo', minutos_restantes: 40 },
      { tipo: 'impulso', minutos_restantes: 20 },
    ]);
  });

  it('RN-10: grupo de outra pessoa do canal dá ×1,5 sem gastar nada desta conta', async () => {
    const { saldo, pocoes, voz } = await preparar();
    voz(10, HOJE, { grupoMilesimos: 1500 });
    expect(saldo()).toBe(45);
    expect(pocoes()).toEqual([]);
  });

  it('CA-32: poção, fração e sequência ficam no banco (um reinício perde só o minuto em andamento)', async () => {
    const { linha, pocoes, dar, voz } = await preparar();
    dar('impulso', 30);
    voz(10, HOJE, { bonusPct: 50 });
    expect(pocoes()).toEqual([{ tipo: 'impulso', minutos_restantes: 20 }]);
    expect(linha()).toMatchObject({ fracao_milesimos: 0, seq_dias: 1, seq_ultimo_dia: '2026-12-06', dia_atual: '2026-12-06', minutos_dia: 10 });
    // O crédito seguinte parte só do banco: 20 minutos de impulso, minutos do dia e fração continuam.
    voz(1, HOJE + 60_000, { bonusPct: 50 });
    expect(pocoes()).toEqual([{ tipo: 'impulso', minutos_restantes: 19 }]);
    expect(linha()).toMatchObject({ fracao_milesimos: 500, minutos_dia: 11 });
  });
});
