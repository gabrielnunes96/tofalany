/**
 * Pontos e loja (docs/demandas/pontos-e-loja): saldo por conta, ganho por sessão de voz, compras de tema e vale,
 * extrato. Tudo síncrono (better-sqlite3): cada compra é uma transação só, então duas ao mesmo tempo não deixam o
 * saldo negativo (CA-11).
 */
import { randomInt } from 'node:crypto';
import {
  chaveItem,
  novaValidade,
  qualidadesDosVales,
  QUALIDADES_VALE,
  type ItemLoja,
  type LojaEstadoDto,
  type PocaoAtivaDto,
  type ResultadoPocaoDto,
  type TipoPocao,
  type MovimentoDto,
  type PrecosLoja,
  type QualidadeTela,
  type QualidadeVale,
  type RaridadeAudio,
  type TemaLoja,
  type ValeDto,
} from '@tofalando/shared';
import type { Banco } from '../db/banco.js';
import { ErroHttp } from '../erros.js';
import { ehAdminDaInstalacao } from './comunidades.js';
import { idsDaConta } from './audios-loja.js';
import { diaAnterior, diaDe } from './dia.js';
import type { Config } from '../config.js';
import type { ContextoConta } from '../realtime/pontos.js';

const saldoDe = (banco: Banco, usuarioId: number): number =>
  (banco.prepare('SELECT saldo FROM pontos_saldos WHERE usuario_id = ?').get(usuarioId) as { saldo: number } | undefined)?.saldo ?? 0;

const valesDe = (banco: Banco, usuarioId: number): ValeDto[] =>
  (banco.prepare('SELECT qualidade, expira_em FROM loja_vales WHERE usuario_id = ? ORDER BY qualidade').all(usuarioId) as { qualidade: QualidadeVale; expira_em: number }[]).map(
    (v) => ({ qualidade: v.qualidade, expiraEm: v.expira_em }),
  );

/** pocoes-e-bonus (RN-10): contas com poção de grupo ativa. */
export function compradoresGrupo(banco: Banco): Set<number> {
  return new Set((banco.prepare("SELECT usuario_id FROM pocoes_ativas WHERE tipo = 'grupo'").all() as { usuario_id: number }[]).map((l) => l.usuario_id));
}

/** pocoes-e-bonus: o que o estado da loja mostra além do banco (vem do contador e da atividade, em memória). */
export interface ExtraEstado {
  cfg: ConfigPontos;
  conta: ContextoConta;
  jogoDetectado: boolean;
}

/**
 * Saldo, temas comprados e vales ainda válidos; o administrador da instalação tem tudo liberado (RN-11).
 * Com `extra` (pocoes-e-bonus RF-6): poções, escudo, sequência e bônus do momento. Esses campos só vão quando valem
 * algo: ausente = não tem (o estado vai a cada minuto em voz).
 */
export function estadoLoja(banco: Banco, usuarioId: number, agora: number = Date.now(), extra?: ExtraEstado): LojaEstadoDto {
  const temas = (banco.prepare('SELECT tema FROM loja_temas WHERE usuario_id = ? ORDER BY comprado_em').all(usuarioId) as { tema: TemaLoja }[]).map((t) => t.tema);
  const estado: LojaEstadoDto = {
    saldo: saldoDe(banco, usuarioId),
    temas,
    vales: valesDe(banco, usuarioId).filter((v) => v.expiraEm > agora),
    tudoLiberado: ehAdminDaInstalacao(banco, usuarioId),
    audiosIds: idsDaConta(banco, usuarioId),
  };
  if (!extra) return estado;
  const { cfg, conta } = extra;
  const proprias = banco.prepare('SELECT tipo, minutos_restantes FROM pocoes_ativas WHERE usuario_id = ? ORDER BY tipo DESC').all(usuarioId) as {
    tipo: 'impulso' | 'grupo';
    minutos_restantes: number;
  }[];
  const pocoes: PocaoAtivaDto[] = [
    ...proprias.map((p) => ({
      tipo: p.tipo,
      multiplicador: (p.tipo === 'impulso' ? cfg.pocoes.impulsoMilesimos : cfg.pocoes.grupoMilesimos) / 1000,
      minutosRestantes: p.minutos_restantes,
    })),
    ...conta.grupos.map((g) => ({ tipo: 'grupo' as const, multiplicador: g.milesimos / 1000, deId: g.deId })),
  ];
  if (pocoes.length > 0) estado.pocoes = pocoes;
  const linha = banco.prepare('SELECT escudo, seq_dias, seq_ultimo_dia, dia_atual, minutos_dia FROM pontos_saldos WHERE usuario_id = ?').get(usuarioId) as
    | (LinhaSequencia & { escudo: number })
    | undefined;
  if (linha?.escudo) estado.escudo = true;
  if (linha) {
    const seq = sequencia(linha, diaDe(agora), 0, cfg.bonus);
    if (seq.dias > 0 || seq.bonusPct > 0) estado.sequencia = { dias: seq.dias, bonusPct: seq.bonusPct };
  }
  if (conta.bonusAgora.transmissao || conta.bonusAgora.juntos) estado.bonusAgora = { ...conta.bonusAgora };
  const bloqueios: NonNullable<LojaEstadoDto['bloqueiosHoje']> = {};
  if (usadasHoje(banco, usuarioId, 'caos', agora) >= cfg.pocoes.limiteDiaCaos) bloqueios.caos = true;
  if (usadasHoje(banco, usuarioId, 'roubada', agora) >= cfg.pocoes.limiteDiaRoubada) bloqueios.roubada = true;
  if (bloqueios.caos || bloqueios.roubada) estado.bloqueiosHoje = bloqueios;
  // Sempre o booleano: o app distingue "sem jogo" (false, mostra o aviso da transmissão) de servidor antigo (ausente).
  estado.jogoDetectado = extra.jogoDetectado;
  return estado;
}

/**
 * Qualidades extras que a conta tem pela loja agora: as dos vales ativos; o administrador da instalação tem todos os
 * vales (2K continua só pelo cargo de cada servidor, técnica seção 6).
 */
export function qualidadesDaLoja(banco: Banco, usuarioId: number, agora: number = Date.now()): QualidadeTela[] {
  if (ehAdminDaInstalacao(banco, usuarioId)) return QUALIDADES_VALE;
  return qualidadesDosVales(valesDe(banco, usuarioId), agora);
}

/**
 * Credita pontos de voz. `movimentoId`: a linha de ganho da sessão em andamento (uma por sessão de voz, RF-9);
 * sem ela, abre uma nova. Devolve o id da linha, para os próximos minutos da mesma sessão.
 */
export function creditar(banco: Banco, usuarioId: number, pontos: number, movimentoId: number | null, agora: number = Date.now()): number | null {
  // Nada a creditar (minuto incompleto): não mexe no saldo nem abre linha vazia no extrato.
  if (!Number.isInteger(pontos) || pontos <= 0) return movimentoId;
  return banco.transaction(() => {
    banco
      .prepare('INSERT INTO pontos_saldos (usuario_id, saldo, atualizado_em) VALUES (?, ?, ?) ON CONFLICT(usuario_id) DO UPDATE SET saldo = saldo + excluded.saldo, atualizado_em = excluded.atualizado_em')
      .run(usuarioId, pontos, agora);
    return linhaDeGanho(banco, usuarioId, pontos, movimentoId, agora);
  })();
}

/** relatar-bugs-e-melhorias (D-2): credita uma recompensa com linha própria no extrato. Chamar dentro de uma transação. */
export function creditarRecompensa(banco: Banco, usuarioId: number, motivo: 'bug' | 'melhoria', pontos: number, agora: number = Date.now()): void {
  if (pontos <= 0) return;
  banco
    .prepare('INSERT INTO pontos_saldos (usuario_id, saldo, atualizado_em) VALUES (?, ?, ?) ON CONFLICT(usuario_id) DO UPDATE SET saldo = saldo + excluded.saldo, atualizado_em = excluded.atualizado_em')
    .run(usuarioId, pontos, agora);
  banco
    .prepare("INSERT INTO pontos_movimentos (usuario_id, tipo, item, valor, criado_em, atualizado_em) VALUES (?, 'ganho', ?, ?, ?, ?)")
    .run(usuarioId, `recompensa:${motivo}`, pontos, agora, agora);
}

/** Soma `pontos` à linha de ganho da sessão (RF-9) ou abre outra; chamada dentro da transação do crédito. */
function linhaDeGanho(banco: Banco, usuarioId: number, pontos: number, movimentoId: number | null, agora: number): number {
  if (movimentoId !== null) {
    const r = banco.prepare("UPDATE pontos_movimentos SET valor = valor + ?, atualizado_em = ? WHERE id = ? AND usuario_id = ? AND tipo = 'ganho'").run(pontos, agora, movimentoId, usuarioId);
    if (r.changes === 1) return movimentoId;
  }
  return Number(
    banco.prepare("INSERT INTO pontos_movimentos (usuario_id, tipo, item, valor, criado_em, atualizado_em) VALUES (?, 'ganho', NULL, ?, ?, ?)").run(usuarioId, pontos, agora, agora).lastInsertRowid,
  );
}

/** pocoes-e-bonus: o que o crédito de voz precisa da configuração. */
export type ConfigPontos = Pick<Config['pontos'], 'porMinuto' | 'bonus' | 'pocoes'>;

/** Colunas da sequência diária em `pontos_saldos` (migração 027). */
export interface LinhaSequencia {
  seq_dias: number;
  seq_ultimo_dia: string | null;
  dia_atual: string | null;
  minutos_dia: number;
}

/**
 * Sequência diária (pocoes-e-bonus RN-6, RN-7): `bonusPct` vale para os minutos de hoje (+10% por dia seguido antes de
 * hoje, até o teto); hoje entra na sequência quando soma `minutosDia` válidos. Devolve também a linha nova.
 */
export function sequencia(l: LinhaSequencia, hoje: string, minutos: number, cfg: ConfigPontos['bonus']): { bonusPct: number; dias: number; linha: LinhaSequencia } {
  const ontem = diaAnterior(hoje);
  const ateOntem = l.seq_ultimo_dia === ontem ? l.seq_dias : l.seq_ultimo_dia === hoje ? l.seq_dias - 1 : 0;
  const minutosDia = (l.dia_atual === hoje ? l.minutos_dia : 0) + minutos;
  const contaHoje = l.seq_ultimo_dia === hoje || minutosDia >= cfg.minutosDia;
  return {
    bonusPct: Math.min(ateOntem * cfg.sequenciaPctDia, cfg.sequenciaMaxPct),
    dias: contaHoje ? ateOntem + 1 : ateOntem,
    linha: { seq_dias: contaHoje ? ateOntem + 1 : l.seq_dias, seq_ultimo_dia: contaHoje ? hoje : l.seq_ultimo_dia, dia_atual: hoje, minutos_dia: minutosDia },
  };
}

/** Bônus do momento vindos do contador (pocoes-e-bonus T3) e a poção de grupo de outra pessoa do canal, em milésimos. */
export interface ContextoCredito {
  minutos: number;
  /** Transmissão com jogo + jogando juntos, em % sobre o ganho base. */
  bonusPct: number;
  /** Maior poção de grupo de outra pessoa do canal que vale para esta conta agora (1000 = nenhuma). */
  grupoMilesimos: number;
}

/**
 * Crédito de voz (pocoes-e-bonus RN-1, RN-6, RN-8 a RN-11), numa transação: ganho = base × (1 + bônus + sequência) ×
 * maior multiplicador (impulso, grupo próprio ou de outra pessoa do canal), minuto a minuto; consome os minutos de todas
 * as poções da conta; a fração em milésimos fica guardada até completar um ponto. A linha de ganho da sessão (RF-9) recebe
 * só a parte inteira. Devolve o id da linha, como `creditar`.
 */
export function creditarVoz(banco: Banco, usuarioId: number, ctx: ContextoCredito, movimentoId: number | null, cfg: ConfigPontos, agora: number = Date.now()): number | null {
  if (!Number.isInteger(ctx.minutos) || ctx.minutos <= 0) return movimentoId;
  return banco.transaction(() => {
    const linha = (banco.prepare('SELECT fracao_milesimos, seq_dias, seq_ultimo_dia, dia_atual, minutos_dia FROM pontos_saldos WHERE usuario_id = ?').get(usuarioId) as
      | (LinhaSequencia & { fracao_milesimos: number })
      | undefined) ?? { fracao_milesimos: 0, seq_dias: 0, seq_ultimo_dia: null, dia_atual: null, minutos_dia: 0 };
    // O dia é o do crédito: um minuto feito antes da meia-noite pode cair no dia novo se o tique vier depois (até 15 s).
    const seq = sequencia(linha, diaDe(agora), ctx.minutos, cfg.bonus);
    const pocoes = new Map(
      (banco.prepare('SELECT tipo, minutos_restantes FROM pocoes_ativas WHERE usuario_id = ?').all(usuarioId) as { tipo: 'impulso' | 'grupo'; minutos_restantes: number }[]).map(
        (p) => [p.tipo, p.minutos_restantes],
      ),
    );
    const impulso = pocoes.get('impulso') ?? 0;
    const grupo = pocoes.get('grupo') ?? 0;
    const pct = 100 + ctx.bonusPct + seq.bonusPct;
    let ganhoMil = 0;
    for (let m = 0; m < ctx.minutos; m++) {
      const mult = Math.max(m < impulso ? cfg.pocoes.impulsoMilesimos : 1000, m < grupo ? cfg.pocoes.grupoMilesimos : 1000, ctx.grupoMilesimos);
      ganhoMil += Math.floor((cfg.porMinuto * pct * mult) / 100);
    }
    // RN-11: todas as poções da conta correm, mesmo a que não prevaleceu; a que acaba some (o CHECK não deixa chegar a 0).
    if (pocoes.size > 0) {
      banco.prepare('DELETE FROM pocoes_ativas WHERE usuario_id = ? AND minutos_restantes <= ?').run(usuarioId, ctx.minutos);
      banco.prepare('UPDATE pocoes_ativas SET minutos_restantes = minutos_restantes - ?, atualizado_em = ? WHERE usuario_id = ?').run(ctx.minutos, agora, usuarioId);
    }
    const total = linha.fracao_milesimos + ganhoMil;
    const pontos = Math.floor(total / 1000);
    banco
      .prepare(
        `INSERT INTO pontos_saldos (usuario_id, saldo, atualizado_em, fracao_milesimos, seq_dias, seq_ultimo_dia, dia_atual, minutos_dia) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(usuario_id) DO UPDATE SET saldo = saldo + excluded.saldo, atualizado_em = excluded.atualizado_em, fracao_milesimos = excluded.fracao_milesimos,
           seq_dias = excluded.seq_dias, seq_ultimo_dia = excluded.seq_ultimo_dia, dia_atual = excluded.dia_atual, minutos_dia = excluded.minutos_dia`,
      )
      .run(usuarioId, pontos, agora, total % 1000, seq.linha.seq_dias, seq.linha.seq_ultimo_dia, seq.linha.dia_atual, seq.linha.minutos_dia);
    return pontos > 0 ? linhaDeGanho(banco, usuarioId, pontos, movimentoId, agora) : movimentoId;
  })();
}

/**
 * pocoes-e-bonus (RN-14, RN-17): quantas poções do tipo a conta comprou hoje (dia de Brasília). O extrato é a fonte: uma
 * linha `compra` com item `pocao:<tipo>` por compra. Olha só as últimas 27 h (o dia mais longo, com folga).
 */
export function usadasHoje(banco: Banco, usuarioId: number, tipo: TipoPocao, agora: number): number {
  const hoje = diaDe(agora);
  const linhas = banco
    .prepare("SELECT criado_em FROM pontos_movimentos WHERE usuario_id = ? AND tipo = 'compra' AND item = ? AND criado_em > ?")
    .all(usuarioId, `pocao:${tipo}`, agora - 27 * 60 * 60_000) as { criado_em: number }[];
  return linhas.filter((l) => diaDe(l.criado_em) === hoje).length;
}

/** Sorteio inteiro em [min, max) (node:crypto, não previsível pelo app); injetável nos testes. */
export type Sortear = (min: number, max: number) => number;
export const sortearSeguro: Sortear = (min, max) => randomInt(min, max);

/**
 * larapio-premio-raro (RN-1): valor do roubo antes do limite do saldo. Com chance de `roubadaPremioPorMil` em mil, o prêmio
 * raro; senão, um inteiro de `roubadaMin` a `roubadaMax` (com os dois), todos com a mesma chance.
 */
export function sortearRoubo(cfg: Config['pontos']['pocoes'], sortear: Sortear = sortearSeguro): { valor: number; premio: boolean } {
  if (sortear(0, 1000) < cfg.roubadaPremioPorMil) return { valor: cfg.roubadaPremio, premio: true };
  return { valor: sortear(cfg.roubadaMin, cfg.roubadaMax + 1), premio: false };
}

export interface OpcoesPocao {
  agora?: number;
  sortear?: Sortear;
}

/**
 * Compra de poção (pocoes-e-bonus RN-9, RN-10, RN-12 a RN-15, RN-19 a RN-21; ADR-4), numa transação só: limite do dia,
 * débito do preço, efeito e extrato. O administrador da instalação compra como qualquer pessoa (RN-20).
 * Devolve o preço cobrado, o resultado para o app e o sorteio bruto (só para o log do servidor).
 */
export function comprarPocao(
  banco: Banco,
  usuarioId: number,
  tipo: Exclude<TipoPocao, 'roubada'>,
  cfg: Config['pontos'],
  opcoes: OpcoesPocao = {},
): { valor: number; resultado?: ResultadoPocaoDto; sorteio?: number } {
  const agora = opcoes.agora ?? Date.now();
  const sortear = opcoes.sortear ?? sortearSeguro;
  const preco = cfg.precos.pocoes[tipo];
  return banco
    .transaction(() => {
      if (tipo === 'caos' && usadasHoje(banco, usuarioId, 'caos', agora) >= cfg.pocoes.limiteDiaCaos) {
        throw new ErroHttp(409, 'limite_diario', 'Você já usou a poção do caos hoje.');
      }
      if (tipo === 'escudo') {
        const r = banco.prepare('UPDATE pontos_saldos SET saldo = saldo - ?, escudo = 1, atualizado_em = ? WHERE usuario_id = ? AND saldo >= ? AND escudo = 0').run(preco, agora, usuarioId, preco);
        if (r.changes === 0) {
          const l = banco.prepare('SELECT saldo, escudo FROM pontos_saldos WHERE usuario_id = ?').get(usuarioId) as { saldo: number; escudo: number } | undefined;
          if (l?.escudo) throw new ErroHttp(409, 'escudo_guardado', 'Você já tem um escudo guardado.');
          throw new ErroHttp(409, 'saldo_insuficiente', `Faltam ${preco - (l?.saldo ?? 0)} pontos.`);
        }
      } else {
        const r = banco.prepare('UPDATE pontos_saldos SET saldo = saldo - ?, atualizado_em = ? WHERE usuario_id = ? AND saldo >= ?').run(preco, agora, usuarioId, preco);
        if (r.changes === 0) throw new ErroHttp(409, 'saldo_insuficiente', `Faltam ${preco - saldoDe(banco, usuarioId)} pontos.`);
      }
      const movimento = banco.prepare('INSERT INTO pontos_movimentos (usuario_id, tipo, item, valor, contraparte_id, criado_em, atualizado_em) VALUES (?, ?, ?, ?, ?, ?, ?)');
      movimento.run(usuarioId, 'compra', `pocao:${tipo}`, -preco, null, agora, agora);

      if (tipo === 'impulso' || tipo === 'grupo') {
        // RN-9/RN-10: comprar com uma ativa soma o tempo.
        banco
          .prepare(
            'INSERT INTO pocoes_ativas (usuario_id, tipo, minutos_restantes, atualizado_em) VALUES (?, ?, ?, ?) ON CONFLICT(usuario_id, tipo) DO UPDATE SET minutos_restantes = minutos_restantes + excluded.minutos_restantes, atualizado_em = excluded.atualizado_em',
          )
          .run(usuarioId, tipo, cfg.pocoes.minutos, agora);
        return { valor: preco };
      }
      if (tipo === 'escudo') return { valor: preco };

      // Poção do caos (RN-12, RN-13, RN-15): sorteio sobre o saldo já descontado; o escudo anula a perda e é gasto.
      const sorteio = sortear(-cfg.pocoes.caosFaixa, cfg.pocoes.caosFaixa + 1);
      const { saldo, escudo } = banco.prepare('SELECT saldo, escudo FROM pontos_saldos WHERE usuario_id = ?').get(usuarioId) as { saldo: number; escudo: number };
      const protegeu = escudo === 1 && sorteio < 0;
      // `|| 0`: com saldo 0, Math.max(-x, -0) daria -0.
      const efetivo = Math.max(protegeu ? 0 : sorteio, -saldo) || 0;
      banco.prepare('UPDATE pontos_saldos SET saldo = saldo + ?, escudo = 0, atualizado_em = ? WHERE usuario_id = ?').run(efetivo, agora, usuarioId);
      movimento.run(usuarioId, 'caos', protegeu ? 'escudo' : null, efetivo, null, agora, agora);
      const resultado: ResultadoPocaoDto = { valor: efetivo };
      if (protegeu) resultado.escudoProtegeu = true;
      return { valor: preco, resultado, sorteio };
    })
    .immediate();
}

/**
 * Poção roubada (pocoes-e-bonus RN-16 a RN-18; ADR-4), numa transação: limite do dia, alguém para roubar, débito do
 * preço, sorteio da vítima entre `candidatos` (quem está na voz do mesmo canal, sem o comprador e sem quem está em
 * carência, montado pela rota; o ToOuvini nunca entra na presença de voz) e do valor (`sortearRoubo`, limitado ao saldo da vítima), e o extrato dos dois.
 * larapio-premio-raro (RN-6): `premio` só quando saiu o prêmio raro e algum ponto foi levado.
 * Roubo de 0 também vale (R-14): a poção foi usada.
 */
export function comprarRoubada(
  banco: Banco,
  usuarioId: number,
  candidatos: readonly number[],
  cfg: Config['pontos'],
  opcoes: OpcoesPocao = {},
): { valor: number; resultado: ResultadoPocaoDto & { vitima: { id: number; nome: string } } } {
  const agora = opcoes.agora ?? Date.now();
  const sortear = opcoes.sortear ?? sortearSeguro;
  const preco = cfg.precos.pocoes.roubada;
  return banco
    .transaction(() => {
      if (usadasHoje(banco, usuarioId, 'roubada', agora) >= cfg.pocoes.limiteDiaRoubada) {
        throw new ErroHttp(409, 'limite_diario', 'Você já usou a Poção do Larápio hoje.');
      }
      const outros = candidatos.filter((id) => id !== usuarioId);
      if (outros.length === 0) throw new ErroHttp(409, 'sem_vitima', 'Entre num canal de voz com mais alguém para roubar.');
      const r = banco.prepare('UPDATE pontos_saldos SET saldo = saldo - ?, atualizado_em = ? WHERE usuario_id = ? AND saldo >= ?').run(preco, agora, usuarioId, preco);
      if (r.changes === 0) throw new ErroHttp(409, 'saldo_insuficiente', `Faltam ${preco - saldoDe(banco, usuarioId)} pontos.`);
      const vitima = outros[sortear(0, outros.length)]!;
      const sorteio = sortearRoubo(cfg.pocoes, sortear);
      const valor = Math.min(sorteio.valor, saldoDe(banco, vitima));
      if (valor > 0) {
        // Só credita o que de fato saiu da vítima; senão desfaz tudo (preço incluído).
        const debito = banco.prepare('UPDATE pontos_saldos SET saldo = saldo - ?, atualizado_em = ? WHERE usuario_id = ? AND saldo >= ?').run(valor, agora, vitima, valor);
        if (debito.changes !== 1) throw new Error('Roubo: o saldo da vítima mudou no meio da compra.');
        banco.prepare('UPDATE pontos_saldos SET saldo = saldo + ?, atualizado_em = ? WHERE usuario_id = ?').run(valor, agora, usuarioId);
      }
      const movimento = banco.prepare('INSERT INTO pontos_movimentos (usuario_id, tipo, item, valor, contraparte_id, criado_em, atualizado_em) VALUES (?, ?, ?, ?, ?, ?, ?)');
      movimento.run(usuarioId, 'compra', 'pocao:roubada', -preco, null, agora, agora);
      movimento.run(usuarioId, 'roubo', null, valor, vitima, agora, agora);
      movimento.run(vitima, 'roubo', null, -valor, usuarioId, agora, agora);
      const nome = (banco.prepare('SELECT nome_exibicao AS n FROM usuarios WHERE id = ?').get(vitima) as { n: string } | undefined)?.n ?? 'Alguém';
      return { valor: preco, resultado: { valor, vitima: { id: vitima, nome }, ...(sorteio.premio && valor > 0 ? { premio: true as const } : {}) } };
    })
    .immediate();
}

/** Preço do item na configuração do servidor (RN-6). */
export const precoDe = (precos: PrecosLoja, item: Exclude<ItemLoja, { tipo: 'audio' }>): number => (item.tipo === 'tema' ? precos.tema : precos.vales[item.qualidade]);

/**
 * Compra (RN-5, RN-7, RN-8, RN-13): desconta o saldo e entrega o item na mesma transação. Sem saldo, nada muda.
 * Devolve o estado novo e o valor cobrado.
 */
export function comprar(banco: Banco, usuarioId: number, item: ItemLoja, precos: PrecosLoja, agora: number = Date.now()): { estado: LojaEstadoDto; valor: number } {
  if (ehAdminDaInstalacao(banco, usuarioId)) throw new ErroHttp(409, 'tudo_liberado', 'O administrador já tem tudo liberado.');
  if (item.tipo === 'audio') return comprarAudio(banco, usuarioId, item.audioId, precos, agora);
  const valor = precoDe(precos, item);
  banco.transaction(() => {
    if (item.tipo === 'tema' && banco.prepare('SELECT 1 FROM loja_temas WHERE usuario_id = ? AND tema = ?').get(usuarioId, item.tema)) {
      throw new ErroHttp(409, 'item_ja_comprado', 'Você já tem este tema.');
    }
    const r = banco.prepare('UPDATE pontos_saldos SET saldo = saldo - ?, atualizado_em = ? WHERE usuario_id = ? AND saldo >= ?').run(valor, agora, usuarioId, valor);
    if (r.changes === 0) {
      const falta = valor - saldoDe(banco, usuarioId);
      throw new ErroHttp(409, 'saldo_insuficiente', `Faltam ${falta} pontos.`);
    }
    if (item.tipo === 'tema') {
      banco.prepare('INSERT INTO loja_temas (usuario_id, tema, comprado_em) VALUES (?, ?, ?)').run(usuarioId, item.tema, agora);
    } else {
      const atual = banco.prepare('SELECT expira_em FROM loja_vales WHERE usuario_id = ? AND qualidade = ?').get(usuarioId, item.qualidade) as { expira_em: number } | undefined;
      banco
        .prepare('INSERT INTO loja_vales (usuario_id, qualidade, expira_em) VALUES (?, ?, ?) ON CONFLICT(usuario_id, qualidade) DO UPDATE SET expira_em = excluded.expira_em')
        .run(usuarioId, item.qualidade, novaValidade(atual?.expira_em, agora));
    }
    banco
      .prepare("INSERT INTO pontos_movimentos (usuario_id, tipo, item, valor, criado_em, atualizado_em) VALUES (?, 'compra', ?, ?, ?, ?)")
      .run(usuarioId, chaveItem(item), -valor, agora, agora);
  })();
  return { estado: estadoLoja(banco, usuarioId, agora), valor };
}

/**
 * audios-na-loja (RN-3 a RN-5, A5–A7): o áudio precisa estar à venda; raridade e preço são lidos dentro da transação
 * (vale o preço do momento da compra); a posse é única por (conta, áudio) e o débito é condicional.
 */
function comprarAudio(banco: Banco, usuarioId: number, audioId: number, precos: PrecosLoja, agora: number): { estado: LojaEstadoDto; valor: number } {
  const valor = banco.transaction(() => {
    const audio = banco.prepare('SELECT raridade FROM loja_audios WHERE id = ? AND retirado_em IS NULL').get(audioId) as { raridade: RaridadeAudio } | undefined;
    if (!audio || !precos.audios) throw new ErroHttp(404, 'item_invalido', 'Esse áudio não está à venda.');
    if (banco.prepare('SELECT 1 FROM loja_audios_compras WHERE usuario_id = ? AND audio_id = ?').get(usuarioId, audioId)) {
      throw new ErroHttp(409, 'item_ja_comprado', 'Você já tem este áudio.');
    }
    const preco = precos.audios[audio.raridade];
    const r = banco.prepare('UPDATE pontos_saldos SET saldo = saldo - ?, atualizado_em = ? WHERE usuario_id = ? AND saldo >= ?').run(preco, agora, usuarioId, preco);
    if (r.changes === 0) throw new ErroHttp(409, 'saldo_insuficiente', `Faltam ${preco - saldoDe(banco, usuarioId)} pontos.`);
    banco.prepare('INSERT INTO loja_audios_compras (usuario_id, audio_id, comprado_em) VALUES (?, ?, ?)').run(usuarioId, audioId, agora);
    banco
      .prepare("INSERT INTO pontos_movimentos (usuario_id, tipo, item, valor, criado_em, atualizado_em) VALUES (?, 'compra', ?, ?, ?, ?)")
      .run(usuarioId, chaveItem({ tipo: 'audio', audioId }), -preco, agora, agora);
    return preco;
  })();
  return { estado: estadoLoja(banco, usuarioId, agora), valor };
}

/** Extrato da conta, do mais novo para o mais antigo (RF-9); `antes` pagina pelo id. */
export function extrato(banco: Banco, usuarioId: number, opcoes: { antes?: number; limite?: number } = {}): MovimentoDto[] {
  const pedido = Math.trunc(Number(opcoes.limite ?? 50));
  const limite = Number.isFinite(pedido) ? Math.min(Math.max(pedido, 1), 100) : 50;
  const antes = opcoes.antes !== undefined && Number.isInteger(opcoes.antes) ? opcoes.antes : null;
  const linhas = banco
    .prepare(
      `SELECT m.id, m.tipo, m.item, m.valor, m.atualizado_em, u.nome_exibicao AS outra FROM pontos_movimentos m LEFT JOIN usuarios u ON u.id = m.contraparte_id
       WHERE m.usuario_id = ? AND (? IS NULL OR m.id < ?) ORDER BY m.id DESC LIMIT ?`,
    )
    .all(usuarioId, antes, antes, limite) as { id: number; tipo: MovimentoDto['tipo']; item: string | null; valor: number; atualizado_em: number; outra: string | null }[];
  // audios-na-loja (RF-3): o nome do áudio é o de hoje (técnica R-4); áudio apagado fica sem nome.
  const nomeAudio = banco.prepare('SELECT nome FROM loja_audios WHERE id = ?');
  return linhas.map((l) => {
    const m: MovimentoDto = { id: l.id, tipo: l.tipo, item: l.item, valor: l.valor, em: l.atualizado_em };
    // pocoes-e-bonus (RF-7): quem roubou ou foi roubado; o escudo que anulou a perda do caos.
    if (l.outra) m.nomeOutraPessoa = l.outra;
    if (l.tipo === 'caos' && l.item === 'escudo') m.escudo = true;
    const audio = /^audio:(\d+)$/.exec(l.item ?? '');
    if (audio) {
      const nome = (nomeAudio.get(Number(audio[1])) as { nome: string } | undefined)?.nome;
      if (nome) m.nomeItem = nome;
    }
    return m;
  });
}
