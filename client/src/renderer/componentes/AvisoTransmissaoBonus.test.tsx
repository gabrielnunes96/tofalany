// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { AvisoTransmissaoBonus } from './AvisoTransmissaoBonus';

afterEach(cleanup);

const props = { transmitindo: true, jogosLigado: false, jogoDetectado: false as boolean | undefined, aoAbrirAtividade: () => {} };

describe('AvisoTransmissaoBonus (pocoes-e-bonus, RN-4)', () => {
  it('CA-5: opção desligada e transmitindo → aviso com botão que abre Atividade', () => {
    const aoAbrirAtividade = vi.fn();
    render(<AvisoTransmissaoBonus {...props} aoAbrirAtividade={aoAbrirAtividade} />);
    expect(screen.getByRole('status').textContent).toContain('Mostrar o jogo que estou jogando');
    fireEvent.click(screen.getByRole('button', { name: 'Abrir configurações' }));
    expect(aoAbrirAtividade).toHaveBeenCalledTimes(1);
  });

  it('CA-6: opção ligada sem jogo → aviso sem botão; jogo detectado → some', () => {
    const { rerender } = render(<AvisoTransmissaoBonus {...props} jogosLigado />);
    expect(screen.getByRole('status').textContent).toBe('O bônus de transmissão vale só com um jogo aberto.');
    expect(screen.queryByRole('button')).toBeNull();
    rerender(<AvisoTransmissaoBonus {...props} jogosLigado jogoDetectado />);
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('sem transmissão ou servidor sem poções → nada', () => {
    const { container, rerender } = render(<AvisoTransmissaoBonus {...props} transmitindo={false} />);
    expect(container.innerHTML).toBe('');
    rerender(<AvisoTransmissaoBonus {...props} jogoDetectado={undefined} />);
    expect(container.innerHTML).toBe('');
  });
});
