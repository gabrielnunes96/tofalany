// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { CanalDto } from '@tofalando/shared';
import { BarraLateral } from './BarraLateral';

/** reordenar-canais, T4: menu do canal com "Mover para cima" e "Mover para baixo" (CA-3, CA-4). */
afterEach(cleanup);

const canais: CanalDto[] = [
  { id: 1, tipo: 'texto', nome: 'geral', posicao: 1 },
  { id: 9, tipo: 'texto', nome: 'memes', posicao: 2 },
  { id: 8, tipo: 'texto', nome: 'avisos', posicao: 3 },
  { id: 2, tipo: 'voz', nome: 'Sala 1', posicao: 1 },
];
const u = (id: number, nome: string) => ({ id, usuario: nome, nomeExibicao: nome, cor: '#00f0ff', avatarUrl: null, cargo: 'membro' as const });
const base = {
  nomeServidor: 'T',
  canais,
  canalAtivo: 1,
  aoAbrir: vi.fn(),
  aoCriar: vi.fn(async () => null),
  dms: [],
  dmAtiva: null,
  aoAbrirDm: vi.fn(),
  ehAdmin: false,
  aoRenomear: vi.fn(async () => null),
  aoRemover: vi.fn(async () => null),
  usuarios: [u(1, 'ana'), u(2, 'bia')],
  voz: [{ usuarioId: 2, canalVozId: 2, mudo: false, surdo: false, camera: false }],
  falando: [],
  minhaVoz: null,
  euId: 1,
};

const botaoTexto = (nome: string) => within(screen.getByRole('listitem', { name: `Canal de texto ${nome}` })).getAllByRole('button')[0]!;
const menu = (nome: string) => screen.queryByRole('menu', { name: `Opções de ${nome}` });

describe('menu do canal (reordenar-canais)', () => {
  it('CA-3: o canal do meio tem as duas opções; "Mover para cima" leva para a posição 1 e fecha o menu', () => {
    const aoMoverCanal = vi.fn(async () => null);
    render(<BarraLateral {...base} aoMoverCanal={aoMoverCanal} />);
    fireEvent.contextMenu(botaoTexto('memes'));
    const m = menu('memes')!;
    expect(within(m).getAllByRole('menuitem').map((b) => b.textContent)).toEqual(['Mover para cima', 'Mover para baixo']);
    fireEvent.click(within(m).getByRole('menuitem', { name: 'Mover para cima' }));
    expect(aoMoverCanal).toHaveBeenCalledWith(9, 1);
    expect(menu('memes')).toBeNull();
  });

  it('CA-3: o primeiro não tem "para cima"; o último não tem "para baixo" e desce para a posição certa', () => {
    const aoMoverCanal = vi.fn(async () => null);
    render(<BarraLateral {...base} aoMoverCanal={aoMoverCanal} />);
    fireEvent.contextMenu(botaoTexto('geral'));
    expect(within(menu('geral')!).getAllByRole('menuitem').map((b) => b.textContent)).toEqual(['Mover para baixo']);
    fireEvent.click(within(menu('geral')!).getByRole('menuitem', { name: 'Mover para baixo' }));
    expect(aoMoverCanal).toHaveBeenCalledWith(1, 2);
    fireEvent.contextMenu(botaoTexto('avisos'));
    expect(within(menu('avisos')!).getAllByRole('menuitem').map((b) => b.textContent)).toEqual(['Mover para cima']);
  });

  it('Esc fecha e devolve o foco ao canal; canal sozinho no tipo não abre menu', () => {
    render(<BarraLateral {...base} aoMoverCanal={vi.fn(async () => null)} />);
    const memes = botaoTexto('memes');
    memes.focus();
    fireEvent.contextMenu(memes);
    expect(document.activeElement?.textContent).toBe('Mover para cima');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(menu('memes')).toBeNull();
    expect(document.activeElement).toBe(memes);
    fireEvent.contextMenu(screen.getByRole('button', { name: 'Entrar no canal de voz Sala 1' }));
    expect(menu('Sala 1')).toBeNull();
  });

  it('clique direito no campo de renomear sala não abre o menu (fica o do sistema); clique fora fecha', () => {
    render(<BarraLateral {...base} canais={[...canais, { id: 3, tipo: 'voz', nome: 'Sala 2', posicao: 2 }]} aoMoverCanal={vi.fn(async () => null)} />);
    fireEvent.click(screen.getByRole('button', { name: 'Renomear canal de voz Sala 1' }));
    const campo = screen.getByLabelText('Novo nome do canal de voz Sala 1');
    const evento = fireEvent.contextMenu(campo);
    expect(evento).toBe(true);
    expect(menu('Sala 1')).toBeNull();
    fireEvent.contextMenu(screen.getByRole('button', { name: 'Entrar no canal de voz Sala 2' }));
    expect(menu('Sala 2')).not.toBeNull();
    fireEvent.mouseDown(document.body);
    expect(menu('Sala 2')).toBeNull();
  });

  it('CA-4: sem a permissão, o clique direito no canal não abre o menu', () => {
    render(<BarraLateral {...base} />);
    fireEvent.contextMenu(botaoTexto('memes'));
    expect(menu('memes')).toBeNull();
  });

  it('o clique direito numa pessoa dentro da sala abre o menu da pessoa, não o do canal', () => {
    const aoMenuPessoa = vi.fn();
    render(<BarraLateral {...base} canais={[...canais, { id: 3, tipo: 'voz', nome: 'Sala 2', posicao: 2 }]} aoMoverCanal={vi.fn(async () => null)} aoMenuPessoa={aoMenuPessoa} />);
    fireEvent.contextMenu(within(screen.getByRole('list', { name: 'Na voz em Sala 1' })).getByRole('listitem', { name: 'bia' }));
    expect(aoMenuPessoa).toHaveBeenCalled();
    expect(menu('Sala 1')).toBeNull();
  });
});
