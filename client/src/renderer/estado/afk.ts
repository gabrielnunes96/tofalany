import type { TransmissaoDto } from '@tofalando/shared';

/**
 * mover-e-afk (RN-7, RN-8): vai para a sala de AFK quem está numa sala de voz (que não é a de AFK) há o tempo escolhido
 * sem falar e sem mexer no teclado e no mouse, a não ser que esteja com a câmera ligada, transmitindo a tela ou
 * assistindo à transmissão de alguém (afk-assistindo-transmissao, RN-1). Sozinho na sala também vai (D-3).
 */
export function deveIrParaAfk(e: {
  afk: { canalId: number; minutos: number } | null;
  minhaVoz: number | null;
  ociosoSegundos: number;
  ultimaFalaMs: number;
  agora: number;
  camera: boolean;
  tela: boolean;
  assistindo: boolean;
}): boolean {
  if (!e.afk || e.minhaVoz === null || e.minhaVoz === e.afk.canalId) return false;
  if (e.camera || e.tela || e.assistindo) return false;
  const limiteS = e.afk.minutos * 60;
  return e.ociosoSegundos >= limiteS && (e.agora - e.ultimaFalaMs) / 1000 >= limiteS;
}

/**
 * afk-assistindo-transmissao (RN-2, RN-3): estou assistindo quando a transmissão de tela de outra pessoa, na minha sala,
 * me tem entre os espectadores (a lista que o servidor mantém e os outros veem). Câmeras não têm espectadores, então não
 * contam; servidor antigo, sem a lista, também não.
 */
export function assistindoTransmissao(transmissoes: readonly TransmissaoDto[], minhaVoz: number | null, euId: number | undefined): boolean {
  if (minhaVoz === null || euId === undefined) return false;
  return transmissoes.some((t) => t.canalVozId === minhaVoz && t.usuarioId !== euId && !!t.espectadores?.includes(euId));
}

/**
 * mover-e-afk (RN-9, RN-15): controles ao trocar de sala. Indo para a AFK: guarda o mudo de antes e fica mudo e sem câmera;
 * saindo dela: o mudo volta como estava. `mudoAntes` null = não veio da AFK.
 */
export function controlesAoTrocar<T extends { mudo: boolean; camera: boolean }>(
  controles: T,
  mudoAntes: boolean | null,
  paraAfk: boolean,
): { controles: T; mudoAntes: boolean | null } {
  if (paraAfk) return { controles: { ...controles, mudo: true, camera: false }, mudoAntes: mudoAntes ?? controles.mudo };
  if (mudoAntes !== null) return { controles: { ...controles, mudo: mudoAntes }, mudoAntes: null };
  return { controles, mudoAntes: null };
}

/** E2E: adianta o relógio da vigia (a última fala fica "antiga" sem esperar minutos). Só o modo de teste mexe. */
export const relogioAfk = { adiantarMs: 0 };

/** De quanto em quanto tempo o app confere a inatividade (ms). */
export const INTERVALO_VIGIA_AFK_MS = 15_000;
