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
    const itens = screen.getAllByRole('button').map((b) => b.textContent);
    expect(itens).toEqual(['Impulso ×3 · 42 min', 'Sequência 4 dias +30%', 'Escudo guardado']);
  });

  it('grupo de outra pessoa sem minutos, com vírgula; bônus do momento', () => {
    expect(
      indicadoresPontos({ ...base, pocoes: [{ tipo: 'grupo', multiplicador: 1.5, deId: 2 }], bonusAgora: { transmissao: true, juntos: true } }).map((i) => i.texto),
    ).toEqual(['Grupo ×1,5', 'Transmitindo jogo', 'Jogando juntos']);
  });

  it('sequência de 1 dia sem bônus ainda; zero dias não aparece', () => {
    expect(indicadoresPontos({ ...base, sequencia: { dias: 1, bonusPct: 0 } }).map((i) => i.texto)).toEqual(['Sequência 1 dia']);
    expect(indicadoresPontos({ ...base, sequencia: { dias: 0, bonusPct: 0 } })).toEqual([]);
  });

  it('servidor antigo (sem os campos novos): nada aparece', () => {
    const { container } = render(<IndicadoresPontos estado={base} />);
    expect(container.innerHTML).toBe('');
  });
});

const REGRAS = { transmissaoPct: 50, juntosPct: 50, sequenciaPctDia: 10, sequenciaMaxPct: 50, minutosDia: 10 };
const dica = (estado: Partial<LojaEstadoDto>, regras: typeof REGRAS | null = REGRAS) => indicadoresPontos({ ...base, ...estado }, regras).map((i) => i.dica);

describe('explicação dos itens do painel (explicar-bonus, T2)', () => {
  it('CA-1: sequência de 1 dia explica a regra com os números e que o bônus começa amanhã', () => {
    expect(dica({ sequencia: { dias: 1, bonusPct: 0 } })).toEqual([
      'Dias seguidos em que você ficou pelo menos 10 min na voz com alguém. Do 2º dia seguido em diante, +10% por dia nos pontos de voz, até +50%. Um dia sem os 10 min zera. O bônus começa amanhã, se você ficar 10 min na voz com alguém de novo.',
    ]);
  });

  it('CA-2: sequência de 3 dias diz o bônus de hoje', () => {
    expect(dica({ sequencia: { dias: 3, bonusPct: 20 } })[0]).toMatch(/ Hoje: \+20%\.$/);
  });

  it('CA-3: transmissão, jogar junto, impulso, grupo (próprio e de outra pessoa) e escudo têm explicação', () => {
    expect(
      dica({
        pocoes: [
          { tipo: 'impulso', multiplicador: 3, minutosRestantes: 42 },
          { tipo: 'grupo', multiplicador: 1.5, minutosRestantes: 10 },
          { tipo: 'grupo', multiplicador: 1.5, deId: 2 },
        ],
        bonusAgora: { transmissao: true, juntos: true },
        escudo: true,
      }),
    ).toEqual([
      'Poção de impulso: multiplica os seus pontos de voz. O tempo só corre enquanto você está na voz.',
      'Poção de grupo: os pontos de voz de todo mundo no seu canal rendem mais. O tempo só corre enquanto você está na voz.',
      'Poção de grupo de alguém do seu canal: os seus pontos de voz rendem mais enquanto vocês estão no mesmo canal.',
      '+50% nos seus pontos de voz enquanto você transmite a tela com um jogo aberto.',
      '+50% nos seus pontos de voz enquanto alguém do seu canal joga o mesmo jogo que você.',
      'Anula a perda da próxima poção do caos.',
    ]);
  });

  it('CA-4: cada item é um botão descrito pela própria explicação (leitor de tela e teclado)', () => {
    render(<IndicadoresPontos estado={{ ...base, sequencia: { dias: 2, bonusPct: 10 }, escudo: true }} regras={REGRAS} />);
    const botoes = screen.getAllByRole('button');
    expect(botoes).toHaveLength(2);
    for (const b of botoes) {
      const id = b.getAttribute('aria-describedby')!;
      const alvo = document.getElementById(id)!;
      expect(alvo.getAttribute('role')).toBe('tooltip');
      expect(alvo.closest('li')).toBe(b.closest('li'));
    }
    expect(screen.getByRole('button', { name: 'Escudo guardado' }).getAttribute('aria-describedby')).not.toBe(botoes[0]!.getAttribute('aria-describedby'));
    expect(screen.getByRole('button', { name: 'Sequência 2 dias +10%' })).toHaveProperty('type', 'button');
  });

  it('CA-4: Esc tira o foco (fecha a dica) sem chegar a quem está por trás; a dica renderizada leva os números', () => {
    const fora = vi.fn();
    render(
      <div onKeyDown={fora}>
        <IndicadoresPontos estado={{ ...base, sequencia: { dias: 1, bonusPct: 0 } }} regras={REGRAS} />
      </div>,
    );
    const botao = screen.getByRole('button', { name: 'Sequência 1 dia' });
    expect(document.getElementById(botao.getAttribute('aria-describedby')!)!.textContent).toContain('pelo menos 10 min');
    botao.focus();
    expect(document.activeElement).toBe(botao);
    fireEvent.keyDown(botao, { key: 'Escape' });
    expect(document.activeElement).not.toBe(botao);
    expect(fora).not.toHaveBeenCalled();
  });

  it('duas poções de grupo iguais (de pessoas diferentes) aparecem as duas', () => {
    render(<IndicadoresPontos estado={{ ...base, pocoes: [{ tipo: 'grupo', multiplicador: 1.5, deId: 2 }, { tipo: 'grupo', multiplicador: 1.5, deId: 3 }] }} />);
    expect(screen.getAllByRole('button', { name: 'Grupo ×1,5' })).toHaveLength(2);
  });

  it('CA-6: os números vêm das regras do servidor', () => {
    const regras = { transmissaoPct: 30, juntosPct: 20, sequenciaPctDia: 5, sequenciaMaxPct: 25, minutosDia: 15 };
    const [tr, ju, seq] = dica({ sequencia: { dias: 3, bonusPct: 10 }, bonusAgora: { transmissao: true, juntos: true } }, regras);
    expect(seq).toContain('pelo menos 15 min');
    expect(seq).toContain('+5% por dia');
    expect(seq).toContain('até +25%');
    expect(tr).toMatch(/^\+30%/);
    expect(ju).toMatch(/^\+20%/);
  });

  it('CA-7 e CA-8: servidor antigo (sem regras) explica sem números e nunca com campo vazio; nada fala de faixa ou máximo', () => {
    const textos = dica({ sequencia: { dias: 1, bonusPct: 0 }, bonusAgora: { transmissao: true, juntos: true }, escudo: true }, null);
    for (const t of textos) {
      expect(t).not.toMatch(/\d|undefined|null|NaN/);
      expect(t).not.toMatch(/faixa|máximo/i);
    }
    expect(textos[0]).toMatch(/^Mais nos seus pontos de voz/);
  });
});

describe('Golpe de mestre (larapio-premio-raro, T2)', () => {
  it('CA-8: a vítima do prêmio raro recebe o aviso especial; CA-10: o roubo comum fica como antes', () => {
    expect(textoRoubado({ deNome: 'ana', valor: 6000, premio: true })).toBe('Golpe de mestre! ana roubou 6.000 pontos de você.');
    expect(textoRoubado({ deNome: 'ana', valor: 640 })).toBe('ana roubou 640 pontos de você.');
  });

  it('CA-9: sem pontos levados, nunca é golpe de mestre', () => {
    expect(textoRoubado({ deNome: 'ana', valor: 0, premio: true })).toBe('ana tentou roubar seus pontos, mas não levou nada.');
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
