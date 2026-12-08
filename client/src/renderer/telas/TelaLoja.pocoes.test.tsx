// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { CatalogoLojaDto, CompraPocaoDto, LojaEstadoDto, MovimentoDto, RegrasBonusDto, TipoPocao } from '@tofalando/shared';
import { TelaLoja, descreverMovimento, textoResultadoPocao } from './TelaLoja';

afterEach(cleanup);

const PRECOS: CatalogoLojaDto['precos'] = {
  tema: 600,
  vales: { '720p60': 200, '1080p30': 300, '1080p60': 600 },
  pocoes: { impulso: 600, grupo: 600, caos: 800, escudo: 500, roubada: 400 },
};
const estado = (e: Partial<LojaEstadoDto> = {}): LojaEstadoDto => ({ saldo: 0, temas: [], vales: [], tudoLiberado: false, ...e });

function montar(e: LojaEstadoDto, opcoes: { comPocoes?: boolean; resposta?: CompraPocaoDto; extrato?: MovimentoDto[]; regrasBonus?: RegrasBonusDto } = {}) {
  const api = {
    loja: vi.fn(async () => ({ precos: PRECOS, pontosPorMinuto: 1, estado: e })),
    comprarNaLoja: vi.fn(async () => e),
    extratoLoja: vi.fn(async () => ({ movimentos: opcoes.extrato ?? [] })),
    comprarPocao: vi.fn(async (_t: TipoPocao) => opcoes.resposta ?? { estado: e }),
  };
  const aoComprar = vi.fn();
  render(<TelaLoja estado={e} api={api} temaAtual="neon" aoUsarTema={vi.fn()} aoComprar={aoComprar} aoVoltar={vi.fn()} comPocoes={opcoes.comPocoes ?? true} regrasBonus={opcoes.regrasBonus} />);
  return { api, aoComprar };
}

const cartao = async (nome: string) => (await screen.findByRole('heading', { name: nome })).closest('li')!;

describe('TelaLoja: poções (pocoes-e-bonus)', () => {
  it('sem o recurso do servidor, a seção Poções não aparece', async () => {
    montar(estado({ saldo: 5000 }), { comPocoes: false });
    await screen.findByRole('heading', { name: 'Vales de transmissão' });
    expect(screen.queryByRole('heading', { name: 'Poções' })).toBeNull();
  });

  it('CA-18: compra a poção do caos com confirmação e mostra o resultado e o saldo novo', async () => {
    const novo = estado({ saldo: 3000 + 1234 });
    const { api, aoComprar } = montar(estado({ saldo: 3800 }), { resposta: { estado: novo, resultado: { valor: 1234 } } });
    fireEvent.click(within(await cartao('Poção do caos')).getByRole('button', { name: 'Comprar por 800 pontos' }));
    expect(screen.getByRole('dialog', { name: 'Confirmar compra' }).textContent).toContain('Comprar a poção do caos por 800 pontos?');
    fireEvent.click(screen.getByRole('button', { name: 'Comprar' }));
    await waitFor(() => expect(aoComprar).toHaveBeenCalledWith(novo));
    expect(api.comprarPocao).toHaveBeenCalledWith('caos');
    expect(screen.getByRole('status').textContent).toBe('O caos te deu +1.234 pontos! Saldo: 4.234 pontos.');
  });

  it('CA-25 e limites do dia: botões desligados com o motivo', async () => {
    montar(estado({ saldo: 5000, escudo: true, bloqueiosHoje: { caos: true, roubada: true } }));
    for (const [nome, motivo] of [
      ['Poção do caos', 'Já usada hoje'],
      ['Poção do Larápio', 'Já usada hoje'],
      ['Escudo', 'Você já tem um escudo'],
    ]) {
      const b = within(await cartao(nome!)).getByRole('button', { name: motivo });
      expect((b as HTMLButtonElement).disabled).toBe(true);
    }
    expect((within(await cartao('Poção de impulso')).getByRole('button', { name: 'Comprar por 600 pontos' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('sem saldo: diz quanto falta', async () => {
    montar(estado({ saldo: 100 }));
    expect((within(await cartao('Escudo')).getByRole('button', { name: 'Faltam 400 pontos' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('CA-30: o administrador (tudo liberado) também compra poções', async () => {
    const { api } = montar(estado({ saldo: 600, tudoLiberado: true }));
    fireEvent.click(within(await cartao('Poção de impulso')).getByRole('button', { name: 'Comprar por 600 pontos' }));
    fireEvent.click(screen.getByRole('button', { name: 'Comprar' }));
    await waitFor(() => expect(api.comprarPocao).toHaveBeenCalledWith('impulso'));
  });

  it('CA-26: a roubada mostra quem foi roubado e quanto', async () => {
    montar(estado({ saldo: 1000 }), { resposta: { estado: estado({ saldo: 830 }), resultado: { valor: 230, vitima: { id: 3, nome: 'Beto' } } } });
    fireEvent.click(within(await cartao('Poção do Larápio')).getByRole('button', { name: 'Comprar por 400 pontos' }));
    fireEvent.click(screen.getByRole('button', { name: 'Comprar' }));
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Você roubou 230 pontos de Beto!'));
  });

  it('erro do servidor (limite) aparece e não aplica estado', async () => {
    const { api, aoComprar } = montar(estado({ saldo: 5000 }));
    api.comprarPocao.mockRejectedValueOnce(new Error('Você já usou a poção do caos hoje.'));
    fireEvent.click(within(await cartao('Poção do caos')).getByRole('button', { name: 'Comprar por 800 pontos' }));
    fireEvent.click(screen.getByRole('button', { name: 'Comprar' }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Você já usou a poção do caos hoje.'));
    expect(aoComprar).not.toHaveBeenCalled();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('extrato com os tipos novos', async () => {
    const m = (x: Partial<MovimentoDto>): MovimentoDto => ({ id: 1, tipo: 'compra', item: null, valor: 0, em: 0, ...x });
    expect(descreverMovimento(m({ item: 'pocao:caos', valor: -800 }))).toBe('Poção do caos');
    expect(descreverMovimento(m({ tipo: 'caos', valor: -200 }))).toBe('Poção do caos');
    expect(descreverMovimento(m({ tipo: 'caos', valor: 0, escudo: true }))).toBe('Poção do caos (o escudo protegeu)');
    expect(descreverMovimento(m({ tipo: 'roubo', valor: 230, nomeOutraPessoa: 'Beto' }))).toBe('Roubou de Beto');
    expect(descreverMovimento(m({ tipo: 'roubo', valor: -230, nomeOutraPessoa: 'Ana' }))).toBe('Ana roubou de você');
    expect(descreverMovimento(m({ item: 'pocao:escudo' }))).toBe('Escudo');
    expect(descreverMovimento(m({ tipo: 'roubo', valor: 0, nomeOutraPessoa: 'Beto' }))).toBe('Roubo sem pontos (Beto)');
  });

  it('textos nunca mostram a faixa do sorteio', async () => {
    montar(estado({ saldo: 0 }));
    await screen.findByRole('heading', { name: 'Poções' });
    const texto = document.body.textContent ?? '';
    for (const n of ['2000', '2.000', '6000', '6.000', '±', 'até 500']) expect(texto).not.toContain(n);
    expect(textoResultadoPocao('caos', { valor: -1500 }, 0)).toBe('O caos levou 1.500 pontos. Saldo: 0 pontos.');
    expect(textoResultadoPocao('caos', { valor: 0, escudoProtegeu: true }, 300)).toContain('escudo te protegeu');
  });
});

describe('TelaLoja: frascos das poções (pocoes-animadas)', () => {
  it('CA-1 e CA-10: cada card de poção tem o seu frasco; os outros itens da loja não têm', async () => {
    montar(estado({ saldo: 5000 }));
    for (const [nome, tipo] of [
      ['Poção de impulso', 'impulso'],
      ['Poção de grupo', 'grupo'],
      ['Poção do caos', 'caos'],
      ['Escudo', 'escudo'],
      ['Poção do Larápio', 'roubada'],
    ] as const) {
      const frascos = (await cartao(nome)).querySelectorAll('svg.frasco');
      expect(frascos.length).toBe(1);
      expect(frascos[0]!.getAttribute('data-frasco')).toBe(tipo);
    }
    expect(document.querySelectorAll('.loja-pocoes svg.frasco').length).toBe(5);
    expect(document.querySelectorAll('svg.frasco').length).toBe(5);
  });

  it('CA-5: o diálogo de compra mostra o frasco da poção, grande', async () => {
    montar(estado({ saldo: 5000 }));
    fireEvent.click(within(await cartao('Poção do caos')).getByRole('button', { name: 'Comprar por 800 pontos' }));
    const frasco = screen.getByRole('dialog', { name: 'Confirmar compra' }).querySelector('svg.frasco');
    expect(frasco?.getAttribute('data-frasco')).toBe('caos');
    expect(frasco?.classList.contains('frasco-grande')).toBe(true);
  });

  it('CA-6: o aviso do resultado do caos traz o frasco do caos junto do texto', async () => {
    montar(estado({ saldo: 3800 }), { resposta: { estado: estado({ saldo: 3500 }), resultado: { valor: -300 } } });
    fireEvent.click(within(await cartao('Poção do caos')).getByRole('button', { name: 'Comprar por 800 pontos' }));
    fireEvent.click(screen.getByRole('button', { name: 'Comprar' }));
    const status = await screen.findByRole('status');
    expect(status.querySelector('svg.frasco')?.getAttribute('data-frasco')).toBe('caos');
    expect(status.textContent).toBe('O caos levou 300 pontos. Saldo: 3.500 pontos.');
  });

  it('CA-10: comprar um tema não mostra frasco no diálogo nem no aviso', async () => {
    montar(estado({ saldo: 5000 }));
    fireEvent.click(await cartao('Cinzas do Trono').then((c) => within(c).getByRole('button', { name: 'Comprar por 600 pontos' })));
    expect(screen.getByRole('dialog', { name: 'Confirmar compra' }).querySelector('svg.frasco')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Comprar' }));
    const status = await screen.findByRole('status');
    expect(status.textContent).toBe('Cinzas do Trono é seu.');
    expect(status.querySelector('svg.frasco')).toBeNull();
  });

  it('CA-11: o extrato da compra usa o nome Poção do Larápio', () => {
    expect(descreverMovimento({ id: 1, tipo: 'compra', item: 'pocao:roubada', valor: -400, em: 0 })).toBe('Poção do Larápio');
  });
});

describe('Como ganhar pontos com os números (explicar-bonus, T3)', () => {
  const comoGanhar = async () => (await screen.findByRole('heading', { name: 'Como ganhar pontos' })).closest('section')!.textContent ?? '';
  const REGRAS: RegrasBonusDto = { transmissaoPct: 50, juntosPct: 50, sequenciaPctDia: 10, sequenciaMaxPct: 50, minutosDia: 10 };

  it('CA-5: a sequência por inteiro e o percentual da transmissão e do jogar junto', async () => {
    montar(estado(), { regrasBonus: REGRAS });
    const texto = await comoGanhar();
    expect(texto).toContain('Transmitir a tela jogando rende +50%');
    expect(texto).toContain('também rende +50%.');
    expect(texto).toContain(
      'Sequência: Dias seguidos em que você ficou pelo menos 10 min na voz com alguém. Do 2º dia seguido em diante, +10% por dia nos pontos de voz, até +50%. Um dia sem os 10 min zera.',
    );
  });

  it('CA-6: outra configuração, outros números', async () => {
    montar(estado(), { regrasBonus: { transmissaoPct: 30, juntosPct: 20, sequenciaPctDia: 5, sequenciaMaxPct: 25, minutosDia: 15 } });
    const texto = await comoGanhar();
    for (const t of ['rende +30%', 'rende +20%', 'pelo menos 15 min', '+5% por dia', 'até +25%']) expect(texto).toContain(t);
  });

  it('CA-7: servidor antigo explica sem números e sem campo vazio', async () => {
    montar(estado());
    const texto = await comoGanhar();
    const bonus = texto.slice(texto.indexOf('Transmitir'));
    expect(bonus).toContain('Transmitir a tela jogando rende mais');
    expect(bonus).toContain('Sequência: Dias seguidos em que você passou um tempo na voz com alguém.');
    expect(bonus).not.toMatch(/\d|undefined|null|NaN/);
  });

  it('sem poções no servidor (comPocoes falso), as linhas dos bônus não aparecem', async () => {
    montar(estado(), { comPocoes: false, regrasBonus: REGRAS });
    const texto = await comoGanhar();
    expect(texto).not.toMatch(/Transmitir|Sequência/);
  });
});

describe('Golpe de mestre na compra (larapio-premio-raro, T2)', () => {
  it('CA-8: o prêmio raro mostra o aviso especial; CA-9 e CA-10: sem marca ou sem pontos, o aviso de sempre', () => {
    const beto = { id: 3, nome: 'Beto' };
    expect(textoResultadoPocao('roubada', { valor: 6000, vitima: beto, premio: true }, 0)).toBe('Golpe de mestre! Você roubou 6.000 pontos de Beto!');
    expect(textoResultadoPocao('roubada', { valor: 640, vitima: beto }, 0)).toBe('Você roubou 640 pontos de Beto!');
    expect(textoResultadoPocao('roubada', { valor: 0, vitima: beto, premio: true }, 0)).toBe('Beto não tinha nada para roubar.');
  });

  it('CA-8 pela tela: a compra com prêmio raro mostra o golpe de mestre', async () => {
    montar(estado({ saldo: 1000 }), { resposta: { estado: estado({ saldo: 6600 }), resultado: { valor: 6000, vitima: { id: 3, nome: 'Beto' }, premio: true } } });
    fireEvent.click(within(await cartao('Poção do Larápio')).getByRole('button', { name: 'Comprar por 400 pontos' }));
    fireEvent.click(screen.getByRole('button', { name: 'Comprar' }));
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Golpe de mestre! Você roubou 6.000 pontos de Beto!'));
  });
});

