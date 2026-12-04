// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { AVISO_VOZ_MS, AvisoVoz } from './AvisoVoz';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('bug-aviso-voz-preso: aviso acima do painel enquanto estou na voz', () => {
  it('some sozinho depois do tempo (antes ficava preso até sair da voz)', () => {
    vi.useFakeTimers();
    const aoFechar = vi.fn();
    render(<AvisoVoz texto="Calma: muitas trocas seguidas." aoFechar={aoFechar} />);
    expect(screen.getByRole('alert').textContent).toContain('Calma: muitas trocas seguidas.');
    act(() => vi.advanceTimersByTime(AVISO_VOZ_MS - 1));
    expect(aoFechar).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(aoFechar).toHaveBeenCalledTimes(1);
  });

  it('tem o × para fechar na hora', () => {
    const aoFechar = vi.fn();
    render(<AvisoVoz texto="Você foi para a sala de AFK por inatividade." aoFechar={aoFechar} />);
    fireEvent.click(screen.getByRole('button', { name: 'Fechar aviso da voz' }));
    expect(aoFechar).toHaveBeenCalledTimes(1);
  });

  it('um aviso novo recomeça a contagem', () => {
    vi.useFakeTimers();
    const aoFechar = vi.fn();
    const { rerender } = render(<AvisoVoz texto="primeiro" aoFechar={aoFechar} />);
    act(() => vi.advanceTimersByTime(AVISO_VOZ_MS - 1000));
    rerender(<AvisoVoz texto="segundo" aoFechar={aoFechar} />);
    act(() => vi.advanceTimersByTime(AVISO_VOZ_MS - 1));
    expect(aoFechar).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(aoFechar).toHaveBeenCalledTimes(1);
  });
});
