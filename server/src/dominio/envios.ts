/**
 * Envios dos membros (docs/demandas/relatar-bugs-e-melhorias): bugs, melhorias e áudios sugeridos numa tabela só (D-1).
 * O crédito e a mudança de situação ficam sempre na mesma transação, então ninguém recebe duas vezes.
 */
import type { AvisoEnvioDto, EnvioAdminDto, EnvioDto, RaridadeAudio, SituacaoEnvio, TipoEnvio } from '@tofalando/shared';
import type { Banco } from '../db/banco.js';
import type { Config } from '../config.js';
import { ErroHttp } from '../erros.js';
import { inserirAudio } from './audios-loja.js';
import { diaDe } from './dia.js';
import { creditarRecompensa } from './loja.js';

interface LinhaEnvio {
  id: number;
  usuario_id: number;
  tipo: TipoEnvio;
  texto: string;
  versao_app: string | null;
  sistema: string | null;
  arquivo: string | null;
  duracao_ms: number | null;
  situacao: SituacaoEnvio;
  mensagem: string | null;
  pontos: number;
  criado_em: number;
}

const paraDto = (l: LinhaEnvio): EnvioDto => ({
  id: l.id,
  tipo: l.tipo,
  texto: l.texto,
  situacao: l.situacao,
  mensagem: l.mensagem,
  pontos: l.pontos,
  em: l.criado_em,
  ...(l.arquivo && l.duracao_ms !== null ? { url: `/files/${l.arquivo}`, duracaoMs: l.duracao_ms } : {}),
});

const paraAdminDto = (l: LinhaEnvio & { nome: string }): EnvioAdminDto => ({ ...paraDto(l), autor: { id: l.usuario_id, nome: l.nome }, versaoApp: l.versao_app, sistema: l.sistema });

const buscar = (banco: Banco, id: number) => banco.prepare('SELECT * FROM envios WHERE id = ?').get(id) as LinhaEnvio | undefined;

const pendentesDe = (banco: Banco, usuarioId: number, tipo: TipoEnvio): number =>
  (banco.prepare("SELECT COUNT(*) AS n FROM envios WHERE usuario_id = ? AND tipo = ? AND situacao = 'pendente'").get(usuarioId, tipo) as { n: number }).n;

/** RN-8: melhorias da conta no dia de Brasília (a janela de 48 h só limita a leitura). */
export function melhoriasHoje(banco: Banco, usuarioId: number, agora: number = Date.now()): number {
  const linhas = banco.prepare("SELECT criado_em FROM envios WHERE usuario_id = ? AND tipo = 'melhoria' AND criado_em > ?").all(usuarioId, agora - 48 * 60 * 60 * 1000) as { criado_em: number }[];
  const hoje = diaDe(agora);
  return linhas.filter((l) => diaDe(l.criado_em) === hoje).length;
}

export interface NovoEnvio {
  tipo: 'bug' | 'melhoria';
  texto: string;
  versaoApp: string | null;
  sistema: string | null;
}

/** RN-2, RN-7, RN-8: o bug fica pendente; a melhoria já paga. */
export function enviar(banco: Banco, usuarioId: number, novo: NovoEnvio, cfg: Config['envios'], agora: number = Date.now()): EnvioDto {
  return banco
    .transaction(() => {
      if (novo.tipo === 'melhoria' && melhoriasHoje(banco, usuarioId, agora) >= cfg.limiteDiaMelhorias) {
        throw new ErroHttp(409, 'limite_diario', 'Você já mandou todas as melhorias de hoje. Amanhã tem mais.');
      }
      if (novo.tipo === 'bug' && pendentesDe(banco, usuarioId, 'bug') >= cfg.limiteBugsEmAnalise) {
        throw new ErroHttp(409, 'limite_pendentes', `Você já tem ${cfg.limiteBugsEmAnalise} bugs em análise. Espere a resposta de um deles.`);
      }
      const pontos = novo.tipo === 'melhoria' ? cfg.recompensaMelhoria : 0;
      const r = banco
        .prepare('INSERT INTO envios (usuario_id, tipo, texto, versao_app, sistema, situacao, pontos, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
        .run(usuarioId, novo.tipo, novo.texto, novo.versaoApp, novo.sistema, novo.tipo === 'bug' ? 'pendente' : 'recebido', pontos, agora);
      if (novo.tipo === 'melhoria') creditarRecompensa(banco, usuarioId, 'melhoria', pontos, agora);
      return paraDto(buscar(banco, Number(r.lastInsertRowid))!);
    })
    .immediate();
}

/** RN-14: conferido antes de ler o arquivo e de novo na transação. */
export function conferirVagaAudio(banco: Banco, usuarioId: number, cfg: Config['envios']): void {
  if (pendentesDe(banco, usuarioId, 'audio') >= cfg.limiteAudiosPendentes) {
    throw new ErroHttp(409, 'limite_pendentes', `Você já tem ${cfg.limiteAudiosPendentes} ${cfg.limiteAudiosPendentes === 1 ? 'áudio esperando' : 'áudios esperando'} aprovação.`);
  }
}

/** RN-11: áudio sugerido, fora da loja até a aprovação. O arquivo já foi conferido e gravado. */
export function enviarAudio(banco: Banco, usuarioId: number, a: { nome: string; arquivo: string; duracaoMs: number }, cfg: Config['envios'], agora: number = Date.now()): EnvioDto {
  return banco
    .transaction(() => {
      conferirVagaAudio(banco, usuarioId, cfg);
      const r = banco
        .prepare("INSERT INTO envios (usuario_id, tipo, texto, arquivo, duracao_ms, situacao, criado_em) VALUES (?, 'audio', ?, ?, ?, 'pendente', ?)")
        .run(usuarioId, a.nome, a.arquivo, a.duracaoMs, agora);
      return paraDto(buscar(banco, Number(r.lastInsertRowid))!);
    })
    .immediate();
}

/** Quantos envios esperam decisão (contador do administrador). */
export const totalPendentes = (banco: Banco): number => (banco.prepare("SELECT COUNT(*) AS n FROM envios WHERE situacao = 'pendente'").get() as { n: number }).n;

/** RN-6: decisões que a conta ainda não viu, da mais antiga para a mais nova. */
export const avisosDe = (banco: Banco, usuarioId: number): AvisoEnvioDto[] =>
  banco
    .prepare("SELECT id, tipo, situacao, texto, pontos, mensagem FROM envios WHERE usuario_id = ? AND situacao IN ('aprovado', 'negado') AND visto_em IS NULL ORDER BY decidido_em, id")
    .all(usuarioId) as AvisoEnvioDto[];

/** RF-2: os últimos envios da conta, do mais novo para o mais antigo. */
export const enviosDe = (banco: Banco, usuarioId: number): EnvioDto[] =>
  (banco.prepare('SELECT * FROM envios WHERE usuario_id = ? ORDER BY id DESC LIMIT 100').all(usuarioId) as LinhaEnvio[]).map(paraDto);

/** RF-3: pendentes primeiro (do mais antigo para o mais novo) e depois os outros; `antes` pagina só os outros. */
export function enviosParaAdmin(banco: Banco, opcoes: { antes?: number; limite?: number } = {}): EnvioAdminDto[] {
  const base = 'SELECT e.*, u.nome_exibicao AS nome FROM envios e JOIN usuarios u ON u.id = e.usuario_id';
  const pendentes = opcoes.antes === undefined ? (banco.prepare(`${base} WHERE e.situacao = 'pendente' ORDER BY e.id`).all() as (LinhaEnvio & { nome: string })[]) : [];
  const outros = banco
    .prepare(`${base} WHERE e.situacao <> 'pendente' AND (? IS NULL OR e.id < ?) ORDER BY e.id DESC LIMIT ?`)
    .all(opcoes.antes ?? null, opcoes.antes ?? null, opcoes.limite ?? 50) as (LinhaEnvio & { nome: string })[];
  return [...pendentes, ...outros].map(paraAdminDto);
}

export interface Decisao {
  aprovar: boolean;
  mensagem: string | null;
  /** Obrigatória ao aprovar um áudio (RN-12). */
  raridade?: RaridadeAudio;
}

/**
 * RN-3 a RN-5: decide uma vez só; a condição no UPDATE impede pagar duas vezes. Áudio aprovado passa para a loja (com ela
 * cheia, a transação desfaz e ele continua pendente); negado, devolve em `apagar` o arquivo a apagar depois do commit.
 */
export function decidir(banco: Banco, id: number, adminId: number, d: Decisao, cfg: Config['envios'], agora: number = Date.now()): { envio: EnvioAdminDto; apagar?: string } {
  return banco
    .transaction(() => {
      const atual = buscar(banco, id);
      if (!atual) throw new ErroHttp(404, 'nao_encontrado', 'Envio não encontrado.');
      const pontos = d.aprovar && atual.tipo === 'bug' ? cfg.recompensaBug : 0;
      const r = banco
        .prepare("UPDATE envios SET situacao = ?, mensagem = ?, pontos = ?, decidido_em = ?, decidido_por = ?, arquivo = NULL WHERE id = ? AND situacao = 'pendente'")
        .run(d.aprovar ? 'aprovado' : 'negado', d.mensagem, pontos, agora, adminId, id);
      if (r.changes !== 1) throw new ErroHttp(409, 'ja_decidido', 'Esse envio já foi decidido.');
      if (atual.tipo === 'audio' && d.aprovar) {
        if (!d.raridade) throw new ErroHttp(400, 'dados_invalidos', 'Escolha a raridade: comum, raro, épico ou lendário.');
        inserirAudio(banco, { nome: atual.texto, arquivo: atual.arquivo!, duracaoMs: atual.duracao_ms!, raridade: d.raridade, criadoPor: atual.usuario_id }, agora);
      }
      if (atual.tipo === 'bug') creditarRecompensa(banco, atual.usuario_id, 'bug', pontos, agora);
      const linha = banco.prepare('SELECT e.*, u.nome_exibicao AS nome FROM envios e JOIN usuarios u ON u.id = e.usuario_id WHERE e.id = ?').get(id) as LinhaEnvio & { nome: string };
      return { envio: paraAdminDto(linha), ...(atual.arquivo && !d.aprovar ? { apagar: atual.arquivo } : {}) };
    })
    .immediate();
}

/** RN-6: o autor fechou o aviso. Envio de outra conta ou ainda sem decisão → 404; repetir não muda nada. */
export function marcarVisto(banco: Banco, usuarioId: number, id: number, agora: number = Date.now()): void {
  const r = banco.prepare("UPDATE envios SET visto_em = COALESCE(visto_em, ?) WHERE id = ? AND usuario_id = ? AND situacao IN ('aprovado', 'negado')").run(agora, id, usuarioId);
  if (r.changes !== 1) throw new ErroHttp(404, 'nao_encontrado', 'Envio não encontrado.');
}

/** Conta removida: os envios saem com ela. Chamar dentro da transação; devolve os arquivos a apagar depois do commit. */
export function apagarEnviosDe(banco: Banco, usuarioId: number): string[] {
  const arquivos = (banco.prepare('SELECT arquivo FROM envios WHERE usuario_id = ? AND arquivo IS NOT NULL').all(usuarioId) as { arquivo: string }[]).map((l) => l.arquivo);
  banco.prepare('DELETE FROM envios WHERE usuario_id = ?').run(usuarioId);
  return arquivos;
}
