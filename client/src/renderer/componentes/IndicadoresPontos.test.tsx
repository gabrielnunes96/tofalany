// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { LojaEstadoDto } from '@tofalando/shared';
import { AVISO_ROUBO_MS, AvisoRoubo, IndicadoresPontos, indicadoresPontos, textoRoubado } from './IndicadoresPontos';

afterEach(cleanup);

const base: LojaEstadoDto = { saldo: 100, temas: [], vales: [], tudoLiberado: false };

describe('IndicadoresPontos (pocoes-e-bonus, RF-6)', () => {
  it('CA-29: impulso de 42 min, sequência de 4 dias e escudo', () => {
    render(
      <IndicadoresPontos
        estado={{ ...base, pocoes: [{ tipo: 'impulso', multiplicador: 3, minutosRestantes: 42 }], sequencia: { dias: 4, bonusPct: 30 }, escudo: true }}
      />,
    );
    const itens = screen.getAllByRole('listitem').map((li) => li.textContent);
    expect(itens).toEqual(['Impulso ×3 · 42 min', 'Sequência 4 dias +30%', 'Escudo guardado']);
  });

  it('grupo de outra pessoa sem minutos, com vírgula; bônus do momento', () => {
    expect(
      indicadoresPontos({ ...base, pocoes: [{ tipo: 'grupo', multiplicador: 1.5, deId: 2 }], bonusAgora: { transmissao: true, juntos: true } }),
    ).toEqual(['Grupo ×1,5', 'Transmitindo jogo', 'Jogando juntos']);
  });

  it('sequência de 1 dia sem bônus ainda; zero dias não aparece', () => {
    expect(indicadoresPontos({ ...base, sequencia: { dias: 1, bonusPct: 0 } })).toEqual(['Sequência 1 dia']);
    expect(indicadoresPontos({ ...base, sequencia: { dias: 0, bonusPct: 0 } })).toEqual([]);
  });

  it('servidor antigo (sem os campos novos): nada aparece', () => {
    const { container } = render(<IndicadoresPontos estado={base} />);
    expect(container.innerHTML).toBe('');
  });
});

describe('textoRoubado (RN-18)', () => {
  it('mostra quem roubou e quanto', () => {
    expect(textoRoubado({ deNome: 'Ana', valor: 1234 })).toBe('Ana roubou 1.234 pontos de você.');
    expect(textoRoubado({ deNome: 'Ana', valor: 1 })).toBe('Ana roubou 1 ponto de você.');
    expect(textoRoubado({ deNome: 'Ana', valor: 0 })).toBe('Ana tentou roubar seus pontos, mas não levou nada.');
  });
});

describe('AvisoRoubo (CA-26: aviso some sozinho)', () => {
  afterEach(() => vi.useRealTimers());

  it('some sozinho e reinicia o tempo num roubo novo com o mesmo texto', () => {
    vi.useFakeTimers();
    const aoFechar = vi.fn();
    const { rerender } = render(<AvisoRoubo aviso={{ texto: 'Ana roubou 5 pontos de você.', n: 1 }} aoFechar={aoFechar} />);
    expect(screen.getByRole('alert').textContent).toContain('Ana roubou 5 pontos de você.');
    act(() => vi.advanceTimersByTime(AVISO_ROUBO_MS - 1000));
    rerender(<AvisoRoubo aviso={{ texto: 'Ana roubou 5 pontos de você.', n: 2 }} aoFechar={aoFechar} />);
    act(() => vi.advanceTimersByTime(AVISO_ROUBO_MS - 1000));
    expect(aoFechar).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1000));
    expect(aoFechar).toHaveBeenCalledTimes(1);
  });

  it('fecha pelo × e não mostra nada sem aviso', () => {
    const aoFechar = vi.fn();
    const { rerender, container } = render(<AvisoRoubo aviso={{ texto: 'x', n: 1 }} aoFechar={aoFechar} />);
    fireEvent.click(screen.getByRole('button', { name: 'Fechar aviso de roubo' }));
    expect(aoFechar).toHaveBeenCalled();
    rerender(<AvisoRoubo aviso={null} aoFechar={aoFechar} />);
    expect(container.innerHTML).toBe('');
  });
});
