/**
 * O dia do grupo (pocoes-e-bonus RN-7): de 00:00 a 23:59 no horário de Brasília. O servidor roda em UTC.
 * Usado pela sequência diária, pelos limites diários das poções e pelas datas mostradas.
 */
const FUSO = 'America/Sao_Paulo';
const formatoDia = new Intl.DateTimeFormat('en-CA', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit' });

/** O dia (AAAA-MM-DD) do instante, no horário de Brasília. */
export function diaDe(ms: number): string {
  return formatoDia.format(ms);
}

/** O dia anterior a um AAAA-MM-DD (aritmética de calendário, sem fuso). */
export function diaAnterior(dia: string): string {
  return new Date(Date.parse(`${dia}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
}
