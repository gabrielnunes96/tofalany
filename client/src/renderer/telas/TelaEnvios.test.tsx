// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { EnvioAdminDto, OlaPayload } from '@tofalando/shared';
import { TelaEnvios } from './TelaEnvios';
import { criarLoja } from '../estado/loja';

/** relatar-bugs-e-melhorias, T4: o administrador decide (CA-3, CA-4, CA-5, CA-14, CA-15) e o contador. */
afterEach(cleanup);

const envio = (e: Partial<EnvioAdminDto>): EnvioAdminDto => ({ id: 1, tipo: 'bug', texto: 'O botão não volta.', situacao: 'pendente', mensagem: null, pontos: 0, em: 0, autor: { id: 2, nome: 'Ana' }, versaoApp: '0.25.0', sistema: 'Linux', ...e });
function montar(lista: EnvioAdminDto[]) {
  const api = {
    enviosAdmin: vi.fn(async (antes?: number) => (antes === undefined ? lista : [envio({ id: 1, tipo: 'melhoria', situacao: 'recebido', texto: 'Ideia antiga.' })])),
    decidirEnvio: vi.fn(async (id: number, d: { decisao: 'aprovar' | 'negar' }) => {
      const e = lista.find((x) => x.id === id)!;
      return { ...e, situacao: d.decisao === 'aprovar' ? ('aprovado' as const) : ('negado' as const), pontos: e.tipo === 'bug' && d.decisao === 'aprovar' ? 800 : 0 };
    }),
  };
  const tela = (pendentes: number) => <TelaEnvios api={api} servidorUrl="http://srv" pendentes={pendentes} aoVoltar={vi.fn()} />;
  const { rerender } = render(tela(1));
  return { api, mudar: () => rerender(tela(2)) };
}
const pendentes = async () => within(await screen.findByRole('list', { name: 'Esperando decisão' }));

describe('TelaEnvios', () => {
  it('CA-3: confirma o bug, com autor, versão e sistema à vista, e recarrega', async () => {
    const { api } = montar([envio({ id: 5 })]);
    const lista = await pendentes();
    expect(lista.getByRole('listitem').textContent).toMatch(/Bug de Ana.*app 0\.25\.0 · Linux/);
    fireEvent.click(lista.getByRole('button', { name: 'Confirmar bug' }));
    await waitFor(() => expect(api.decidirEnvio).toHaveBeenCalledWith(5, { decisao: 'aprovar' }));
    expect((await screen.findByRole('status')).textContent).toBe('Bug confirmado: Ana ganhou 800 pontos.');
    expect(api.enviosAdmin).toHaveBeenCalledTimes(2);
  });

  it('CA-4/CA-5: nega com a mensagem; já decidido mostra o erro e recarrega', async () => {
    const { api } = montar([envio({ id: 5 })]);
    const lista = await pendentes();
    fireEvent.change(lista.getByLabelText('Mensagem para Ana (opcional)'), { target: { value: ' Não é bug. ' } });
    fireEvent.click(lista.getByRole('button', { name: 'Negar' }));
    await waitFor(() => expect(api.decidirEnvio).toHaveBeenCalledWith(5, { decisao: 'negar', mensagem: 'Não é bug.' }));
    await screen.findByRole('status');
    api.decidirEnvio.mockRejectedValueOnce(new Error('Esse envio já foi decidido.'));
    fireEvent.click((await pendentes()).getByRole('button', { name: 'Negar' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Esse envio já foi decidido.');
    await waitFor(() => expect(api.enviosAdmin).toHaveBeenCalledTimes(3));
  });

  it('CA-14/CA-15: ouve o áudio; aprovar só com a raridade; negar não precisa dela', async () => {
    const { api } = montar([envio({ id: 7, tipo: 'audio', texto: 'Trovão', url: '/files/a.wav', duracaoMs: 1000 })]);
    const lista = await pendentes();
    expect(lista.getByLabelText('Ouvir Trovão').getAttribute('src')).toBe('http://srv/files/a.wav');
    expect((lista.getByRole('button', { name: 'Aprovar' }) as HTMLButtonElement).disabled).toBe(true);
    expect((lista.getByRole('button', { name: 'Negar' }) as HTMLButtonElement).disabled).toBe(false);
    fireEvent.change(lista.getByLabelText('Raridade de Trovão'), { target: { value: 'epico' } });
    fireEvent.click(lista.getByRole('button', { name: 'Aprovar' }));
    await waitFor(() => expect(api.decidirEnvio).toHaveBeenCalledWith(7, { decisao: 'aprovar', raridade: 'epico' }));
    expect((await screen.findByRole('status')).textContent).toContain('"Trovão" está na loja');
  });

  it('melhorias e decididos ficam embaixo, sem botões; "Ver mais" pagina; envio novo recarrega', async () => {
    const cheia = Array.from({ length: 50 }, (_, i) => envio({ id: 100 - i, tipo: 'melhoria', situacao: 'recebido', texto: `Ideia ${i}` }));
    const { api, mudar } = montar(cheia);
    const lista = within(await screen.findByRole('list', { name: 'Melhorias e decididos' }));
    expect(lista.queryByRole('button')).toBeNull();
    expect(screen.getByText('Nada pendente.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Ver mais' }));
    expect(await screen.findByText('Ideia antiga.')).toBeTruthy();
    expect(api.enviosAdmin).toHaveBeenLastCalledWith(51);
    expect(screen.queryByRole('button', { name: 'Ver mais' })).toBeNull();
    mudar();
    await waitFor(() => expect(api.enviosAdmin).toHaveBeenCalledTimes(3));
  });
});

it('contador: vem no ola, muda pelo evento e é nulo para quem não administra', () => {
  const loja = criarLoja();
  const ola = { servidor: { nome: 's' }, convite: { link: '' }, eu: {}, usuarios: [], canais: [], dms: [], sons: [], voz: [], transmissoes: [], presencas: {}, naoLidas: {} } as unknown as OlaPayload;
  loja.getState().aplicarOla({ ...ola, enviosPendentes: 2 });
  expect(loja.getState().enviosPendentes).toBe(2);
  loja.getState().definirEnviosPendentes(3);
  expect(loja.getState().enviosPendentes).toBe(3);
  loja.getState().aplicarOla(ola);
  expect(loja.getState().enviosPendentes).toBeNull();
});
