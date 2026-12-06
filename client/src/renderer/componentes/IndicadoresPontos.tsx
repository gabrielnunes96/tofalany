import { useEffect, useEffectEvent } from 'react';
import type { LojaEstadoDto } from '@tofalando/shared';

/** Quanto tempo o aviso de roubo fica à vista. */
export const AVISO_ROUBO_MS = 8000;

const vezes = (m: number) => `×${m.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}`;

/** pocoes-e-bonus (RF-6): bônus e poções que valem agora, em texto curto. Servidor antigo (sem os campos) → lista vazia. */
export function indicadoresPontos(estado: LojaEstadoDto): string[] {
  const itens: string[] = [];
  for (const p of estado.pocoes ?? []) {
    const nome = p.tipo === 'impulso' ? 'Impulso' : 'Grupo';
    itens.push(p.minutosRestantes !== undefined ? `${nome} ${vezes(p.multiplicador)} · ${p.minutosRestantes} min` : `${nome} ${vezes(p.multiplicador)}`);
  }
  if (estado.bonusAgora?.transmissao) itens.push('Transmitindo jogo');
  if (estado.bonusAgora?.juntos) itens.push('Jogando juntos');
  const seq = estado.sequencia;
  if (seq && seq.dias > 0) itens.push(`Sequência ${seq.dias} ${seq.dias === 1 ? 'dia' : 'dias'}${seq.bonusPct > 0 ? ` +${seq.bonusPct}%` : ''}`);
  if (estado.escudo) itens.push('Escudo guardado');
  return itens;
}

/** pocoes-e-bonus (RN-18): aviso para quem foi roubado; sempre com o nome de quem roubou. */
export function textoRoubado({ deNome, valor }: { deNome: string; valor: number }): string {
  if (valor <= 0) return `${deNome} tentou roubar seus pontos, mas não levou nada.`;
  return `${deNome} roubou ${valor.toLocaleString('pt-BR')} ${valor === 1 ? 'ponto' : 'pontos'} de você.`;
}

/**
 * Aviso de roubo (RN-18) com estado próprio: aparece dentro e fora da voz, não apaga os avisos da voz e some sozinho.
 * `n` muda a cada roubo, então dois roubos iguais seguidos reiniciam o tempo.
 */
export function AvisoRoubo({ aviso, aoFechar }: { aviso: { texto: string; n: number } | null; aoFechar: () => void }) {
  const fechar = useEffectEvent(aoFechar);
  const n = aviso?.n;
  useEffect(() => {
    if (n === undefined) return;
    const t = setTimeout(fechar, AVISO_ROUBO_MS);
    return () => clearTimeout(t);
  }, [n]);
  if (!aviso) return null;
  return (
    <p className="aviso-ok aviso-voz" role="alert" data-testid="aviso-roubo">
      <span>{aviso.texto}</span>
      <button type="button" className="secundario" aria-label="Fechar aviso de roubo" title="Fechar" onClick={aoFechar}>
        ×
      </button>
    </p>
  );
}

export function IndicadoresPontos({ estado }: { estado: LojaEstadoDto }) {
  const itens = indicadoresPontos(estado);
  if (itens.length === 0) return null;
  return (
    <ul className="indicadores-pontos" aria-label="Bônus e poções ativos" data-testid="indicadores-pontos">
      {itens.map((t) => (
        <li key={t}>{t}</li>
      ))}
    </ul>
  );
}
