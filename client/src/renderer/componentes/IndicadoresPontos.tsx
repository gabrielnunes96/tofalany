import { useEffect, useEffectEvent, useId } from 'react';
import type { LojaEstadoDto, RegrasBonusDto } from '@tofalando/shared';

/** Quanto tempo o aviso de roubo fica à vista. */
export const AVISO_ROUBO_MS = 8000;

const vezes = (m: number) => `×${m.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}`;

/** Um item do painel: o texto curto e a explicação (explicar-bonus, RN-2). */
export interface IndicadorPontos {
  texto: string;
  dica: string;
}

/**
 * pocoes-e-bonus (RF-6): bônus e poções que valem agora, em texto curto. Servidor antigo (sem os campos) → lista vazia.
 * explicar-bonus (RN-2, RN-5): cada item traz a explicação; com as regras do servidor, com os números; sem elas, sem números.
 */
export function indicadoresPontos(estado: LojaEstadoDto, regras: RegrasBonusDto | null = null): IndicadorPontos[] {
  const itens: IndicadorPontos[] = [];
  for (const p of estado.pocoes ?? []) {
    if (p.tipo === 'impulso') {
      itens.push({
        texto: p.minutosRestantes !== undefined ? `Impulso ${vezes(p.multiplicador)} · ${p.minutosRestantes} min` : `Impulso ${vezes(p.multiplicador)}`,
        dica: 'Poção de impulso: multiplica os seus pontos de voz. O tempo só corre enquanto você está na voz.',
      });
    } else {
      itens.push({
        texto: p.minutosRestantes !== undefined ? `Grupo ${vezes(p.multiplicador)} · ${p.minutosRestantes} min` : `Grupo ${vezes(p.multiplicador)}`,
        dica:
          p.deId !== undefined
            ? 'Poção de grupo de alguém do seu canal: os seus pontos de voz rendem mais enquanto vocês estão no mesmo canal.'
            : 'Poção de grupo: os pontos de voz de todo mundo no seu canal rendem mais. O tempo só corre enquanto você está na voz.',
      });
    }
  }
  if (estado.bonusAgora?.transmissao)
    itens.push({
      texto: 'Transmitindo jogo',
      dica: `${regras ? `+${regras.transmissaoPct}%` : 'Mais'} nos seus pontos de voz enquanto você transmite a tela com um jogo aberto.`,
    });
  if (estado.bonusAgora?.juntos)
    itens.push({
      texto: 'Jogando juntos',
      dica: `${regras ? `+${regras.juntosPct}%` : 'Mais'} nos seus pontos de voz enquanto alguém do seu canal joga o mesmo jogo que você.`,
    });
  const seq = estado.sequencia;
  if (seq && seq.dias > 0)
    itens.push({
      texto: `Sequência ${seq.dias} ${seq.dias === 1 ? 'dia' : 'dias'}${seq.bonusPct > 0 ? ` +${seq.bonusPct}%` : ''}`,
      dica: `${explicarSequencia(regras)} ${
        seq.bonusPct > 0
          ? `Hoje: +${seq.bonusPct}%.`
          : `O bônus começa amanhã, se você ficar ${regras ? `${regras.minutosDia} min` : 'um tempo'} na voz com alguém de novo.`
      }`,
    });
  if (estado.escudo) itens.push({ texto: 'Escudo guardado', dica: 'Anula a perda da próxima poção do caos.' });
  return itens;
}

/** explicar-bonus (RN-2, RN-3): a regra da sequência, para o painel e para a loja. */
export function explicarSequencia(regras: RegrasBonusDto | null): string {
  if (!regras) return 'Dias seguidos em que você passou um tempo na voz com alguém. Cada dia seguido aumenta os seus pontos de voz, até um limite. Um dia sem voz zera.';
  const { minutosDia: min, sequenciaPctDia: pct, sequenciaMaxPct: max } = regras;
  return `Dias seguidos em que você ficou pelo menos ${min} min na voz com alguém. Do 2º dia seguido em diante, +${pct}% por dia nos pontos de voz, até +${max}%. Um dia sem os ${min} min zera.`;
}

/**
 * pocoes-e-bonus (RN-18): aviso para quem foi roubado; sempre com o nome de quem roubou.
 * larapio-premio-raro (RN-6): no prêmio raro (o servidor só marca quando levou algo), começa com "Golpe de mestre!".
 */
export function textoRoubado({ deNome, valor, premio }: { deNome: string; valor: number; premio?: boolean }): string {
  if (valor <= 0) return `${deNome} tentou roubar seus pontos, mas não levou nada.`;
  return `${premio ? 'Golpe de mestre! ' : ''}${deNome} roubou ${valor.toLocaleString('pt-BR')} ${valor === 1 ? 'ponto' : 'pontos'} de você.`;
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

/**
 * explicar-bonus (RN-1): cada item é um botão; a explicação aparece ao passar o mouse e ao focar (o clique foca) e é a
 * descrição do botão para o leitor de tela. Esc fecha.
 */
export function IndicadoresPontos({ estado, regras = null }: { estado: LojaEstadoDto; regras?: RegrasBonusDto | null }) {
  const prefixo = `indicador${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const itens = indicadoresPontos(estado, regras);
  if (itens.length === 0) return null;
  return (
    <ul className="indicadores-pontos" aria-label="Bônus e poções ativos" data-testid="indicadores-pontos">
      {itens.map((t, i) => (
        <li key={`${i}-${t.texto}`}>
          <button
            type="button"
            className="indicador"
            aria-describedby={`${prefixo}-${i}`}
            onKeyDown={(e) => {
              // Esc fecha a dica (que está aberta porque o botão tem o foco) sem fechar o que estiver por trás.
              if (e.key !== 'Escape') return;
              e.stopPropagation();
              e.currentTarget.blur();
            }}
          >
            {t.texto}
          </button>
          <span role="tooltip" id={`${prefixo}-${i}`} className="indicador-dica">
            {t.dica}
          </span>
        </li>
      ))}
    </ul>
  );
}
