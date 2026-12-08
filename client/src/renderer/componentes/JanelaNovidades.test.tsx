// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { NOVIDADES } from '@tofalando/shared';
import { JanelaNovidades } from './JanelaNovidades';

afterEach(cleanup);

describe('JanelaNovidades', () => {
  it('mostra a chamada e os itens, não toca som e fecha no "Entendi"', () => {
    const somCriado = vi.fn();
    vi.stubGlobal('AudioContext', somCriado);
    const aoFechar = vi.fn();
    const { rerender } = render(<JanelaNovidades notas={NOVIDADES['0.15.0']!} versao="0.15.0" aoFechar={aoFechar} />);
    const janela = screen.getByRole('dialog', { name: 'Novidades da versão 0.15.0' });
    expect(screen.getByRole('heading', { name: 'O ToFalany está de cara nova' })).toBeTruthy();
    expect(janela.textContent).toContain('Temas refeitos');
    // CA-25: a nota da versão explica a loja e como ganhar pontos.
    expect(janela.textContent).toContain('Loja de pontos');
    expect(janela.textContent).toContain('1 ponto por minuto em voz');
    rerender(<JanelaNovidades notas={NOVIDADES['0.15.0']!} versao="0.15.0" aoFechar={aoFechar} />);
    // Sem som (item 17 do backlog): nenhum áudio é criado.
    expect(somCriado).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
    fireEvent.click(screen.getByRole('button', { name: 'Entendi' }));
    expect(aoFechar).toHaveBeenCalledTimes(1);
  });

  it('CA-34 (pocoes-e-bonus): a 0.21.0 explica bônus e poções sem faixas de sorteio', () => {
    render(<JanelaNovidades notas={NOVIDADES['0.21.0']!} versao="0.21.0" aoFechar={() => undefined} />);
    const texto = screen.getByRole('dialog').textContent ?? '';
    for (const t of ['Bônus transmitindo jogo', 'Mostrar o jogo que estou jogando', 'Jogando juntos', 'Sequência de dias', 'Poções na loja', 'escudo', 'roubada'])
      expect(texto).toContain(t);
    // Nenhum número nas notas: preços, multiplicadores e faixas mudam pela configuração do servidor.
    const notas = NOVIDADES['0.21.0']!;
    for (const t of [notas.chamada ?? '', ...notas.itens.flatMap((i) => [i.titulo, i.texto])]) expect(t).not.toMatch(/\d|\bmil\b|entre .+ e /i);
  });

  it('sem chamada, o título é "Novidades da versão"', () => {
    render(<JanelaNovidades notas={{ itens: [{ titulo: 'A', texto: 'b' }] }} versao="0.14.0" aoFechar={() => undefined} />);
    expect(screen.getByRole('heading', { name: 'Novidades da versão 0.14.0' })).toBeTruthy();
  });

  it('pocoes-animadas (T6): a 0.22.0 fala das poções animadas, do Larápio e do aviso de versão nova, sem números', () => {
    const notas = NOVIDADES['0.22.0']!;
    expect(notas.itens.map((i) => i.titulo)).toEqual(['Poções animadas', 'Poção do Larápio', 'Versão nova mais rápido', 'Reabrir depois de atualizar']);
    for (const t of notas.itens.flatMap((i) => [i.titulo, i.texto])) expect(t).not.toMatch(/\d/);
  });

  it('explicar-bonus (T4): a 0.23.0 fala das explicações dos bônus, sem números', () => {
    const notas = NOVIDADES['0.23.0']!;
    expect(notas.itens.map((i) => i.titulo)).toEqual(['Bônus explicados', 'Como ganhar pontos']);
    for (const t of notas.itens.flatMap((i) => [i.titulo, i.texto])) expect(t).not.toMatch(/\d/);
  });

  it('larapio-premio-raro (T3): a 0.24.0 fala do Larápio sem números', () => {
    const notas = NOVIDADES['0.24.0']!;
    expect(notas.itens.map((i) => i.titulo)).toEqual(['Poção do Larápio']);
    for (const t of notas.itens.flatMap((i) => [i.titulo, i.texto])) expect(t).not.toMatch(/\d/);
  });
});
