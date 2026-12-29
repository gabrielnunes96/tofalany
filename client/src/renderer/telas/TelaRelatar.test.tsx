// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { EnvioDto, MeusEnviosDto } from '@tofalando/shared';
import { TelaRelatar } from './TelaRelatar';
import { sistemaDoAgente } from '../componentes/situacaoEnvio';

/** relatar-bugs-e-melhorias, T3: formulário e lista do membro (CA-1, CA-2, CA-7, CA-8, CA-11). */
afterEach(cleanup);

const envio = (e: Partial<EnvioDto>): EnvioDto => ({ id: 1, tipo: 'bug', texto: 'O botão não volta.', situacao: 'pendente', mensagem: null, pontos: 0, em: 0, ...e });
function montar(d: Partial<MeusEnviosDto> = {}, resposta: Partial<EnvioDto> = {}) {
  const api = {
    meusEnvios: vi.fn(async (): Promise<MeusEnviosDto> => ({ envios: [], recompensas: { bug: 700, melhoria: 40 }, limites: { melhoriasDia: 3, bugsEmAnalise: 5, audiosPendentes: 2 }, melhoriasHoje: 0, ...d })),
    enviarRelato: vi.fn(async (r: { tipo: 'bug' | 'melhoria'; texto: string }) => envio({ ...r, ...resposta })),
  };
  const tela = (atualizacao: number) => <TelaRelatar api={api} versaoApp="0.25.0" sistema="Linux" atualizacao={atualizacao} aoVoltar={vi.fn()} />;
  const { rerender } = render(tela(0));
  return { api, atualizar: () => rerender(tela(1)) };
}
const escrever = (t: string) => fireEvent.change(screen.getByRole('textbox'), { target: { value: t } });

describe('TelaRelatar', () => {
  it('CA-1: envia o bug com a versão e o sistema, limpa o texto e recarrega a lista', async () => {
    const { api } = montar();
    expect(await screen.findByText(/você ganha 700 pontos/)).toBeTruthy();
    expect(screen.getByText(/versão do app \(0\.25\.0\).*\(Linux\)/)).toBeTruthy();
    escrever('  O botão de mutar não volta.  ');
    fireEvent.click(screen.getByRole('button', { name: 'Enviar bug' }));
    await waitFor(() => expect(api.enviarRelato).toHaveBeenCalledWith({ tipo: 'bug', texto: 'O botão de mutar não volta.', versaoApp: '0.25.0', sistema: 'Linux' }));
    expect((await screen.findByRole('status')).textContent).toContain('Bug enviado');
    expect((screen.getByRole('textbox') as HTMLTextAreaElement).value).toBe('');
    expect(api.meusEnvios).toHaveBeenCalledTimes(2);
  });

  it('CA-2: texto curto não sai do app; erro do servidor aparece e mantém o texto', async () => {
    const { api } = montar();
    escrever('curto');
    fireEvent.click(screen.getByRole('button', { name: 'Enviar bug' }));
    expect((await screen.findByRole('alert')).textContent).toContain('pelo menos 10');
    expect(api.enviarRelato).not.toHaveBeenCalled();
    api.enviarRelato.mockRejectedValueOnce(new Error('Calma: muitos envios seguidos.'));
    escrever('Um texto grande o bastante.');
    fireEvent.click(screen.getByRole('button', { name: 'Enviar bug' }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Calma: muitos envios seguidos.'));
    expect((screen.getByRole('textbox') as HTMLTextAreaElement).value).toBe('Um texto grande o bastante.');
  });

  it('CA-7/CA-8: a melhoria mostra os pontos e quantas restam; sem nenhuma, o envio trava e o de bug não', async () => {
    montar({ melhoriasHoje: 2 }, { pontos: 40 });
    fireEvent.click(await screen.findByRole('radio', { name: /Melhoria/ }));
    expect(await screen.findByText('Cada sugestão vale 40 pontos na hora. Resta 1 hoje.')).toBeTruthy();
    escrever('Um tema novo de praia.');
    fireEvent.click(screen.getByRole('button', { name: 'Enviar sugestão' }));
    expect((await screen.findByRole('status')).textContent).toContain('Você ganhou 40 pontos!');
    cleanup();
    montar({ melhoriasHoje: 3 });
    await screen.findByText(/você ganha 700/);
    expect((screen.getByRole('button', { name: 'Enviar bug' }) as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(screen.getByRole('radio', { name: /Melhoria/ }));
    expect((screen.getByRole('button', { name: 'Enviar sugestão' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('CA-11/CA-12: lista com situação, pontos e mensagem, sem os áudios; na fila cheia o bug trava', async () => {
    const { api, atualizar } = montar({
      envios: [
        envio({ id: 9, situacao: 'aprovado', pontos: 700, mensagem: 'Boa!' }),
        envio({ id: 8, tipo: 'audio', texto: 'Trovão' }),
        envio({ id: 7, tipo: 'melhoria', situacao: 'recebido', pontos: 40 }),
        envio({ id: 6 }),
      ],
      limites: { melhoriasDia: 3, bugsEmAnalise: 1, audiosPendentes: 2 },
    });
    const itens = within(await screen.findByRole('list', { name: 'Meus envios' })).getAllByRole('listitem');
    expect(itens).toHaveLength(3);
    expect(itens[0]!.textContent).toMatch(/Confirmado.*\+700 pontos.*Boa!/);
    expect(itens[1]!.textContent).toContain('Recebida');
    expect(itens[2]!.textContent).toContain('Em análise');
    expect((screen.getByRole('button', { name: 'Enviar bug' }) as HTMLButtonElement).disabled).toBe(true);
    atualizar();
    await waitFor(() => expect(api.meusEnvios).toHaveBeenCalledTimes(2));
  });

  it('nome curto do sistema', () => {
    expect(sistemaDoAgente('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')).toBe('Windows');
    expect(sistemaDoAgente('Mozilla/5.0 (X11; Linux x86_64)')).toBe('Linux');
    expect(sistemaDoAgente('Mozilla/5.0 (Linux; Android 14)')).toBe('Android');
  });
});
