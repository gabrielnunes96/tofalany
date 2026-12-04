// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, createEvent, fireEvent, render, screen, within } from '@testing-library/react';
import type { CanalDto } from '@tofalando/shared';
import { BarraLateral } from './BarraLateral';

/** reordenar-canais, T3: arrastar canais de texto e salas de voz (CA-1, CA-4, CA-7). */
afterEach(cleanup);

const canais: CanalDto[] = [
  { id: 1, tipo: 'texto', nome: 'geral', posicao: 1 },
  { id: 9, tipo: 'texto', nome: 'memes', posicao: 2 },
  { id: 2, tipo: 'voz', nome: 'Sala 1', posicao: 1 },
  { id: 4, tipo: 'voz', nome: 'AFK', posicao: 2 },
  { id: 3, tipo: 'voz', nome: 'Sala 2', posicao: 3 },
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
  voz: [{ usuarioId: 2, canalVozId: 4, mudo: false, surdo: false, camera: false }],
  falando: [],
  minhaVoz: null,
  euId: 1,
  afkCanalId: 4,
};

/** DataTransfer mínimo do jsdom. */
function dados() {
  const mapa = new Map<string, string>();
  return {
    setData: (t: string, v: string) => void mapa.set(t, v),
    getData: (t: string) => mapa.get(t) ?? '',
    get types() {
      return [...mapa.keys()];
    },
    effectAllowed: '',
    dropEffect: '',
  };
}

const itemVoz = (nome: string) => screen.getByRole('listitem', { name: `Sala de voz ${nome}` });
const itemTexto = (nome: string) => screen.getByRole('listitem', { name: `Canal de texto ${nome}` });
/** Caixa de 40 px: clientY 10 cai na metade de cima (antes), 30 na de baixo (depois). */
const ANTES = 10;
const DEPOIS = 30;
function soltarEm(alvo: HTMLElement, dt: ReturnType<typeof dados>, y: number, soPassar = false) {
  vi.spyOn(alvo, 'getBoundingClientRect').mockReturnValue({ top: 0, height: 40, bottom: 40, left: 0, right: 40, width: 40, x: 0, y: 0, toJSON: () => ({}) });
  for (const criar of soPassar ? [createEvent.dragOver] : [createEvent.dragOver, createEvent.drop]) {
    const ev = criar(alvo, { dataTransfer: dt });
    Object.defineProperty(ev, 'clientY', { value: y });
    fireEvent(alvo, ev);
  }
}

describe('arrastar canais (reordenar-canais)', () => {
  it('CA-1: arrastar a AFK para depois da Sala 2 pede a posição 3; a marca mostra onde cai', () => {
    const aoMoverCanal = vi.fn();
    render(<BarraLateral {...base} aoMoverCanal={aoMoverCanal} />);
    const dt = dados();
    expect(itemVoz('AFK').getAttribute('draggable')).toBe('true');
    fireEvent.dragStart(itemVoz('AFK'), { dataTransfer: dt });
    soltarEm(itemVoz('Sala 2'), dt, DEPOIS, true);
    expect(itemVoz('Sala 2').className).toContain('solta-depois');
    soltarEm(itemVoz('Sala 2'), dt, DEPOIS);
    expect(aoMoverCanal).toHaveBeenCalledWith(4, 3);
    expect(itemVoz('Sala 2').className).not.toContain('solta-');
  });

  it('canal de texto sobe para antes do primeiro; soltar onde já está não pede nada', () => {
    const aoMoverCanal = vi.fn();
    render(<BarraLateral {...base} aoMoverCanal={aoMoverCanal} />);
    let dt = dados();
    fireEvent.dragStart(itemTexto('memes'), { dataTransfer: dt });
    soltarEm(itemTexto('geral'), dt, ANTES);
    expect(aoMoverCanal).toHaveBeenCalledWith(9, 1);
    aoMoverCanal.mockClear();
    dt = dados();
    fireEvent.dragStart(itemTexto('memes'), { dataTransfer: dt });
    soltarEm(itemTexto('geral'), dt, DEPOIS);
    expect(aoMoverCanal).not.toHaveBeenCalled();
  });

  it('sala de voz sobe para antes de outra; erro do servidor aparece e some no próximo arrasto', async () => {
    const aoMoverCanal = vi.fn(async () => 'Seu cargo não permite reordenar canais.');
    render(<BarraLateral {...base} aoMoverCanal={aoMoverCanal} />);
    let dt = dados();
    fireEvent.dragStart(itemVoz('Sala 2'), { dataTransfer: dt });
    soltarEm(itemVoz('Sala 1'), dt, ANTES);
    expect(aoMoverCanal).toHaveBeenCalledWith(3, 1);
    expect((await screen.findByRole('alert')).textContent).toBe('Seu cargo não permite reordenar canais.');
    dt = dados();
    fireEvent.dragStart(itemVoz('Sala 2'), { dataTransfer: dt });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('RN-3: sala de voz não cai entre canais de texto', () => {
    const aoMoverCanal = vi.fn();
    render(<BarraLateral {...base} aoMoverCanal={aoMoverCanal} />);
    const dt = dados();
    fireEvent.dragStart(itemVoz('AFK'), { dataTransfer: dt });
    soltarEm(itemTexto('geral'), dt, ANTES, true);
    expect(itemTexto('geral').className).not.toContain('solta-');
    soltarEm(itemTexto('geral'), dt, ANTES);
    expect(aoMoverCanal).not.toHaveBeenCalled();
  });

  it('CA-4: sem a permissão (sem aoMoverCanal), nenhum canal é arrastável', () => {
    render(<BarraLateral {...base} />);
    expect(itemVoz('AFK').getAttribute('draggable')).not.toBe('true');
    expect(itemTexto('geral').getAttribute('draggable')).not.toBe('true');
  });

  it('CA-7: arrastar uma pessoa de dentro da sala continua movendo a pessoa, não a sala', () => {
    const aoMoverCanal = vi.fn();
    const aoMover = vi.fn();
    render(<BarraLateral {...base} aoMoverCanal={aoMoverCanal} aoMover={aoMover} />);
    const bia = within(screen.getByRole('list', { name: 'Na voz em AFK' })).getByRole('listitem', { name: 'bia' });
    const dt = dados();
    fireEvent.dragStart(bia, { dataTransfer: dt });
    expect(dt.types).toEqual(['application/x-tofalany-pessoa']);
    const sala1 = screen.getByRole('button', { name: 'Entrar no canal de voz Sala 1' }).parentElement!;
    fireEvent.dragOver(sala1, { dataTransfer: dt });
    fireEvent.drop(sala1, { dataTransfer: dt });
    expect(aoMover).toHaveBeenCalledWith(2, 2);
    expect(aoMoverCanal).not.toHaveBeenCalled();
  });

  it('CA-7: começar o arrasto num nome que não se arrasta (sem "Mover membros") não arrasta a sala', () => {
    const aoMoverCanal = vi.fn();
    render(<BarraLateral {...base} aoMoverCanal={aoMoverCanal} />);
    const bia = within(screen.getByRole('list', { name: 'Na voz em AFK' })).getByRole('listitem', { name: 'bia' });
    expect(bia.getAttribute('draggable')).toBe('false');
    fireEvent.mouseDown(bia);
    const dt = dados();
    // O navegador entrega o dragstart ao <li> arrastável mais próximo: o da sala.
    const evento = fireEvent.dragStart(itemVoz('AFK'), { dataTransfer: dt });
    expect(evento).toBe(false);
    expect(dt.types).toEqual([]);
  });
});
