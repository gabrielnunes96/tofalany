import { useEffect, useEffectEvent } from 'react';

/** Quanto tempo o aviso da voz fica à vista antes de sumir sozinho. */
export const AVISO_VOZ_MS = 8000;

/**
 * Aviso acima do painel do usuário enquanto estou na voz (limite de trocas, câmera, AFK…). Some sozinho e tem o ×;
 * antes ficava preso até sair da voz (bug-aviso-voz-preso).
 */
export function AvisoVoz({ texto, aoFechar }: { texto: string; aoFechar: () => void }) {
  const fechar = useEffectEvent(aoFechar);
  useEffect(() => {
    const t = setTimeout(fechar, AVISO_VOZ_MS);
    return () => clearTimeout(t);
  }, [texto]);
  return (
    <p className="aviso-ok aviso-voz" role="alert">
      <span>{texto}</span>
      <button type="button" className="secundario" aria-label="Fechar aviso da voz" title="Fechar" onClick={aoFechar}>
        ×
      </button>
    </p>
  );
}
