import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { afterEach, describe, expect, it } from 'vitest';
import { lerTipoPocao } from '@tofalando/shared';
import { migrar, versaoBanco } from '../src/db/banco.js';
import { MIGRACOES } from '../src/db/migracoes.js';
import { lerConfig } from '../src/config.js';
import { diaAnterior, diaDe } from '../src/dominio/dia.js';
import { soData } from '../src/dominio/usuarios.js';

const pastas: string[] = [];
afterEach(() => {
  for (const p of pastas.splice(0)) rmSync(p, { recursive: true, force: true });
});

describe('pocoes-e-bonus: base (T1)', () => {
  it('migração 027: o extrato de um banco na 026 é copiado inteiro e passa a aceitar caos e roubo', () => {
    const pasta = mkdtempSync(join(tmpdir(), 'tofalando-027-'));
    pastas.push(pasta);
    const arquivo = join(pasta, 'tofalando.db');
    const banco = new Database(arquivo);
    banco.pragma('foreign_keys = ON');
    migrar(banco, arquivo, MIGRACOES.slice(0, 26));
    expect(versaoBanco(banco)).toBe(26);
    banco.prepare("INSERT INTO usuarios (id, usuario, senha_hash, nome_exibicao, cor, cargo, criado_em) VALUES (1, 'ana', 'x', 'ana', '#00f0ff', 'admin', 1), (2, 'beto', 'x', 'beto', '#00f0ff', 'membro', 1)").run();
    banco.prepare('INSERT INTO pontos_saldos (usuario_id, saldo, atualizado_em) VALUES (1, 900, 5)').run();
    banco.prepare("INSERT INTO pontos_movimentos (id, usuario_id, tipo, item, valor, criado_em, atualizado_em) VALUES (7, 1, 'ganho', NULL, 1500, 2, 3), (8, 1, 'compra', 'tema:gibi', -600, 4, 4)").run();
    expect(() => banco.prepare("INSERT INTO pontos_movimentos (usuario_id, tipo, valor, criado_em, atualizado_em) VALUES (1, 'caos', 1, 1, 1)").run()).toThrow();

    migrar(banco, arquivo);
    expect(versaoBanco(banco)).toBe(MIGRACOES.length);
    expect(banco.prepare('SELECT id, usuario_id, tipo, item, valor, contraparte_id, criado_em, atualizado_em FROM pontos_movimentos ORDER BY id').all()).toEqual([
      { id: 7, usuario_id: 1, tipo: 'ganho', item: null, valor: 1500, contraparte_id: null, criado_em: 2, atualizado_em: 3 },
      { id: 8, usuario_id: 1, tipo: 'compra', item: 'tema:gibi', valor: -600, contraparte_id: null, criado_em: 4, atualizado_em: 4 },
    ]);
    expect(banco.prepare('SELECT saldo, fracao_milesimos, escudo, seq_dias, seq_ultimo_dia, dia_atual, minutos_dia FROM pontos_saldos').get()).toEqual({
      saldo: 900,
      fracao_milesimos: 0,
      escudo: 0,
      seq_dias: 0,
      seq_ultimo_dia: null,
      dia_atual: null,
      minutos_dia: 0,
    });
    banco.prepare("INSERT INTO pontos_movimentos (usuario_id, tipo, valor, criado_em, atualizado_em) VALUES (1, 'caos', -300, 9, 9)").run();
    banco.prepare("INSERT INTO pontos_movimentos (usuario_id, tipo, valor, contraparte_id, criado_em, atualizado_em) VALUES (1, 'roubo', 40, 2, 9, 9)").run();
    expect(() => banco.prepare("INSERT INTO pontos_movimentos (usuario_id, tipo, valor, criado_em, atualizado_em) VALUES (1, 'outro', 1, 1, 1)").run()).toThrow();
    expect(() => banco.prepare('UPDATE pontos_saldos SET fracao_milesimos = 1000').run()).toThrow();
    expect(() => banco.prepare("INSERT INTO pocoes_ativas VALUES (1, 'caos', 10, 1)").run()).toThrow();
    expect(() => banco.prepare("INSERT INTO pocoes_ativas VALUES (1, 'impulso', 0, 1)").run()).toThrow();
    // A vítima apagada não apaga o roubo de quem roubou: a outra pessoa só fica sem nome.
    banco.prepare('DELETE FROM usuarios WHERE id = 2').run();
    expect(banco.prepare("SELECT contraparte_id FROM pontos_movimentos WHERE tipo = 'roubo'").get()).toEqual({ contraparte_id: null });
    expect(banco.prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND name = 'pontos_movimentos_usuario'").get()).toBeTruthy();
    banco.close();
  });

  it('CA-21: o dia vira à meia-noite de Brasília', () => {
    expect(diaDe(Date.parse('2026-12-07T02:50:00Z'))).toBe('2026-12-06');
    expect(diaDe(Date.parse('2026-12-07T03:05:00Z'))).toBe('2026-12-07');
    expect(soData(Date.parse('2026-12-07T03:05:00Z'))).toBe('2026-12-07');
    expect(diaAnterior('2027-03-01')).toBe('2027-02-28');
    expect(diaAnterior('2028-03-01')).toBe('2028-02-29');
    expect(diaAnterior('2027-01-01')).toBe('2026-12-31');
  });

  it('CA-31: preços, bônus e poções com padrões, ajustáveis pela configuração', () => {
    const c = lerConfig({}).pontos;
    expect(c.precos.pocoes).toEqual({ impulso: 600, grupo: 600, caos: 800, escudo: 500, roubada: 400 });
    expect(c.bonus).toEqual({ transmissaoPct: 50, juntosPct: 50, sequenciaPctDia: 10, sequenciaMaxPct: 50, minutosDia: 10 });
    expect(c.pocoes).toEqual({ impulsoMilesimos: 3000, grupoMilesimos: 1500, minutos: 120, caosFaixa: 2000, roubadaMin: 200, roubadaMax: 1000, roubadaPremio: 6000, roubadaPremioPorMil: 1, limiteDiaCaos: 1, limiteDiaRoubada: 1 });
    const outra = lerConfig({
      PRECO_POCAO_IMPULSO: '601',
      PRECO_POCAO_GRUPO: '602',
      PRECO_POCAO_CAOS: '1000',
      PRECO_POCAO_ESCUDO: '501',
      PRECO_POCAO_ROUBADA: '401',
      BONUS_TRANSMISSAO_PCT: '40',
      BONUS_JUNTOS_PCT: '30',
      BONUS_SEQUENCIA_PCT_DIA: '5',
      BONUS_SEQUENCIA_MAX_PCT: '25',
      SEQUENCIA_MINUTOS_DIA: '15',
      POCAO_IMPULSO_MILESIMOS: '2500',
      POCAO_GRUPO_MILESIMOS: '1200',
      POCAO_MINUTOS: '60',
      POCAO_CAOS_FAIXA: '3000',
      POCAO_ROUBADA_MIN: '100',
      POCAO_ROUBADA_MAX: '300',
      POCAO_ROUBADA_PREMIO: '2000',
      POCAO_ROUBADA_PREMIO_POR_MIL: '10',
      LIMITE_DIA_CAOS: '2',
      LIMITE_DIA_ROUBADA: '3',
    }).pontos;
    expect(outra.precos.pocoes).toEqual({ impulso: 601, grupo: 602, caos: 1000, escudo: 501, roubada: 401 });
    expect(outra.bonus).toEqual({ transmissaoPct: 40, juntosPct: 30, sequenciaPctDia: 5, sequenciaMaxPct: 25, minutosDia: 15 });
    expect(outra.pocoes).toEqual({ impulsoMilesimos: 2500, grupoMilesimos: 1200, minutos: 60, caosFaixa: 3000, roubadaMin: 100, roubadaMax: 300, roubadaPremio: 2000, roubadaPremioPorMil: 10, limiteDiaCaos: 2, limiteDiaRoubada: 3 });
    expect(() => lerConfig({ PRECO_POCAO_CAOS: '0' })).toThrow();
    expect(() => lerConfig({ POCAO_IMPULSO_MILESIMOS: '999' })).toThrow();
    expect(() => lerConfig({ BONUS_TRANSMISSAO_PCT: '1001' })).toThrow();
    expect(() => lerConfig({ LIMITE_DIA_CAOS: '0' })).toThrow();
  });

  it('lerTipoPocao: só as cinco poções', () => {
    expect(lerTipoPocao({ tipo: 'caos' })).toBe('caos');
    expect(lerTipoPocao({ tipo: 'tema' })).toBeNull();
    expect(lerTipoPocao(null)).toBeNull();
  });
});
