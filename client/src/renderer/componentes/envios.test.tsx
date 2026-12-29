// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { AvisoEnvioDto, EnvioDto, MeusEnviosDto, OlaPayload } from '@tofalando/shared';
import { AvisoEnvio, textoAvisoEnvio } from './AvisoEnvio';
import { SugerirAudio } from './SugerirAudio';
import { criarLoja } from '../estado/loja';
import { descreverMovimento } from '../telas/TelaLoja';

/** relatar-bugs-e-melhorias, T3: pop-up da decisão, sugestão de áudio e extrato (CA-3, CA-5, CA-6, CA-7, CA-13, CA-14, CA-16). */
afterEach(cleanup);
const aviso = (a: Partial<AvisoEnvioDto> = {}): AvisoEnvioDto => ({ id: 1, tipo: 'bug', situacao: 'aprovado', texto: 'O botão não volta.', pontos: 800, mensagem: null, ...a });

describe('AvisoEnvio', () => {
  it('textos por tipo e decisão', () => {
    expect(textoAvisoEnvio(aviso())).toEqual({ titulo: 'Bug confirmado!', texto: 'Você ganhou 800 pontos. Obrigado por avisar!' });
    expect(textoAvisoEnvio(aviso({ situacao: 'negado', pontos: 0 })).titulo).toBe('Bug não confirmado');
    expect(textoAvisoEnvio(aviso({ tipo: 'audio', texto: 'Trovão', pontos: 0 })).texto).toBe('"Trovão" já está à venda na loja.');
    expect(textoAvisoEnvio(aviso({ tipo: 'audio', situacao: 'negado', texto: 'Trovão', pontos: 0 })).titulo).toBe('Áudio não aprovado');
  });

  it('CA-5: mostra a mensagem; o foco vai para a janela e volta ao fechar; Esc e Entendi fecham', () => {
    const aoFechar = vi.fn();
    const campo = document.body.appendChild(document.createElement('input'));
    campo.focus();
    const { unmount } = render(<AvisoEnvio aviso={aviso({ situacao: 'negado', mensagem: 'Não é bug.' })} restantes={2} aoFechar={aoFechar} />);
    const janela = screen.getByRole('dialog', { name: 'Bug não confirmado' });
    expect(janela.textContent).toContain('Não é bug.');
    expect(janela.textContent).toContain('Mais 2 respostas');
    expect(document.activeElement).toBe(janela);
    fireEvent.keyDown(janela, { key: 'Enter' });
    expect(aoFechar).not.toHaveBeenCalled();
    fireEvent.keyDown(janela, { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'Entendi' }));
    expect(aoFechar).toHaveBeenCalledTimes(2);
    unmount();
    expect(document.activeElement).toBe(campo);
    campo.remove();
  });

  it('CA-6: os avisos vêm no ola, entram na fila sem repetir e saem ao fechar; servidor antigo não manda', () => {
    const loja = criarLoja();
    const ola = { servidor: { nome: 's' }, convite: { link: '' }, eu: {}, usuarios: [], canais: [], dms: [], sons: [], voz: [], transmissoes: [], presencas: {}, naoLidas: {} } as unknown as OlaPayload;
    loja.getState().aplicarOla({ ...ola, avisosEnvios: [aviso()] });
    loja.getState().receberAvisoEnvio(aviso({ id: 2 }));
    loja.getState().receberAvisoEnvio(aviso({ id: 2 }));
    expect(loja.getState().avisosEnvios.map((a) => a.id)).toEqual([1, 2]);
    loja.getState().fecharAvisoEnvio(1);
    expect(loja.getState().avisosEnvios.map((a) => a.id)).toEqual([2]);
    loja.getState().aplicarOla(ola);
    expect(loja.getState().avisosEnvios).toEqual([]);
  });
});

describe('SugerirAudio', () => {
  const envio = (e: Partial<EnvioDto>): EnvioDto => ({ id: 1, tipo: 'audio', texto: 'Trovão', situacao: 'pendente', mensagem: null, pontos: 0, em: 0, ...e });
  function montar(envios: EnvioDto[] = []) {
    const api = {
      meusEnvios: vi.fn(async (): Promise<MeusEnviosDto> => ({ envios, recompensas: { bug: 800, melhoria: 50 }, limites: { melhoriasDia: 3, bugsEmAnalise: 5, audiosPendentes: 2 }, melhoriasHoje: 0 })),
      sugerirAudio: vi.fn(async (nome: string) => envio({ texto: nome })),
    };
    render(<SugerirAudio api={api} servidorUrl="http://srv" />);
    return api;
  }

  it('valida, envia o nome e o arquivo e avisa que fica à espera', async () => {
    const api = montar();
    fireEvent.change(await screen.findByLabelText('Nome do áudio'), { target: { value: ' Trovão ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sugerir áudio' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Escolha um arquivo de áudio.');
    const arquivo = new File(['x'], 't.wav', { type: 'audio/wav' });
    fireEvent.change(screen.getByLabelText('Arquivo de áudio'), { target: { files: [arquivo] } });
    fireEvent.click(screen.getByRole('button', { name: 'Sugerir áudio' }));
    await waitFor(() => expect(api.sugerirAudio).toHaveBeenCalledWith('Trovão', arquivo, 't.wav'));
    expect((await screen.findByRole('status')).textContent).toContain('"Trovão" foi enviado');
  });

  it('CA-13/CA-16: mostra a situação de cada um, ouve só o pendente e some o formulário com a fila cheia', async () => {
    montar([envio({ id: 3, url: '/files/a.wav', duracaoMs: 1000 }), envio({ id: 2, texto: 'Chuva', url: '/files/b.wav', duracaoMs: 1000 }), envio({ id: 1, texto: 'Vento', situacao: 'negado', mensagem: 'Muito alto.' })]);
    expect((await screen.findByRole('listitem', { name: 'Trovão' })).textContent).toContain('Pendente');
    expect(screen.getByLabelText('Ouvir Trovão').getAttribute('src')).toBe('http://srv/files/a.wav');
    expect(screen.getByRole('listitem', { name: 'Vento' }).textContent).toMatch(/Negado.*Muito alto\./);
    expect(screen.queryByLabelText('Ouvir Vento')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Sugerir áudio' })).toBeNull();
  });
});

it('CA-3/CA-7: o extrato separa a recompensa do tempo em voz', () => {
  const m = { id: 1, tipo: 'ganho' as const, valor: 800, em: 0 };
  expect(descreverMovimento({ ...m, item: 'recompensa:bug' })).toBe('Bug confirmado');
  expect(descreverMovimento({ ...m, item: 'recompensa:melhoria' })).toBe('Melhoria sugerida');
  expect(descreverMovimento({ ...m, item: null })).toBe('Tempo em voz');
});
