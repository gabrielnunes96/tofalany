/**
 * Relatos de bug, sugestões de melhoria e áudios sugeridos (docs/demandas/relatar-bugs-e-melhorias): contratos e validação.
 * Recompensas e limites por conta ficam no servidor (configuração).
 */
import type { Resultado } from './validacao.js';

export type TipoEnvio = 'bug' | 'melhoria' | 'audio';
/** Bug e áudio nascem pendentes; a melhoria não passa por decisão. */
export type SituacaoEnvio = 'pendente' | 'aprovado' | 'negado' | 'recebido';

export const ENVIO_TEXTO_MIN = 10;
export const ENVIO_TEXTO_MAX = 2000;
export const ENVIO_MENSAGEM_MAX = 500;
export const ENVIO_VERSAO_MAX = 32;
export const ENVIO_SISTEMA_MAX = 64;

export interface EnvioDto {
  id: number;
  tipo: TipoEnvio;
  /** O relato ou a sugestão; no áudio, o nome dele. */
  texto: string;
  situacao: SituacaoEnvio;
  /** Mensagem do administrador na decisão. */
  mensagem: string | null;
  /** Pontos creditados por este envio. */
  pontos: number;
  em: number;
  /** Só no áudio pendente: `/files/<arquivo>` e a duração. */
  url?: string;
  duracaoMs?: number;
}

/** Visão do administrador da instalação. */
export interface EnvioAdminDto extends EnvioDto {
  autor: { id: number; nome: string };
  versaoApp: string | null;
  sistema: string | null;
}

/** RN-6: decisão que o autor ainda não viu; vira pop-up (evento `envio:decidido` ou, na entrada, `ola.avisosEnvios`). */
export interface AvisoEnvioDto {
  id: number;
  tipo: 'bug' | 'audio';
  situacao: 'aprovado' | 'negado';
  texto: string;
  pontos: number;
  mensagem: string | null;
}

/** GET /api/envios. */
export interface MeusEnviosDto {
  envios: EnvioDto[];
  recompensas: { bug: number; melhoria: number };
  limites: { melhoriasDia: number; bugsEmAnalise: number; audiosPendentes: number };
  melhoriasHoje: number;
}

const tamanho = (t: string) => [...t].length;
/** Tira caracteres de controle (menos a quebra de linha e a tabulação) e espaços das pontas. */
// eslint-disable-next-line no-control-regex
const limpar = (t: string) => t.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim();

/** RN-1: texto do bug ou da melhoria. */
export function validarTextoEnvio(bruto: string): Resultado<string> {
  const texto = limpar(bruto);
  if (tamanho(texto) < ENVIO_TEXTO_MIN) return { ok: false, erro: `Conte um pouco mais: pelo menos ${ENVIO_TEXTO_MIN} caracteres.` };
  if (tamanho(texto) > ENVIO_TEXTO_MAX) return { ok: false, erro: `O texto deve ter no máximo ${ENVIO_TEXTO_MAX} caracteres.` };
  return { ok: true, valor: texto };
}

/** RN-5: mensagem opcional da decisão; vazia = sem mensagem. */
export function validarMensagemEnvio(bruto: string): Resultado<string | null> {
  const texto = limpar(bruto);
  if (tamanho(texto) > ENVIO_MENSAGEM_MAX) return { ok: false, erro: `A mensagem deve ter no máximo ${ENVIO_MENSAGEM_MAX} caracteres.` };
  return { ok: true, valor: texto || null };
}
