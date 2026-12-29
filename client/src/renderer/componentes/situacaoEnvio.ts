import type { SituacaoEnvio, TipoEnvio } from '@tofalando/shared';

/** Como cada situação aparece na tela, por tipo de envio. */
export const NOME_SITUACAO: Record<TipoEnvio, Record<SituacaoEnvio, string>> = {
  bug: { pendente: 'Em análise', aprovado: 'Confirmado', negado: 'Negado', recebido: 'Recebido' },
  melhoria: { pendente: 'Em análise', aprovado: 'Aprovada', negado: 'Negada', recebido: 'Recebida' },
  audio: { pendente: 'Pendente', aprovado: 'Na loja', negado: 'Negado', recebido: 'Recebido' },
};
export const NOME_TIPO: Record<TipoEnvio, string> = { bug: 'Bug', melhoria: 'Melhoria', audio: 'Áudio' };

/** Nome curto do sistema operacional, para o administrador reproduzir o bug. */
export function sistemaDoAgente(agente: string): string {
  if (/Android/i.test(agente)) return 'Android';
  if (/Windows/i.test(agente)) return 'Windows';
  if (/Mac OS/i.test(agente)) return 'macOS';
  if (/Linux/i.test(agente)) return 'Linux';
  return 'Outro';
}
