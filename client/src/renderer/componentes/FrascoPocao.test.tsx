// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { TIPOS_POCAO } from '@tofalando/shared';
import { FrascoPocao } from './FrascoPocao';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('FrascoPocao (pocoes-animadas)', () => {
  it('CA-1: um frasco por poção, cada um com desenho e classe próprios', () => {
    const { container } = render(
      <>
        {TIPOS_POCAO.map((t) => (
          <FrascoPocao key={t} tipo={t} />
        ))}
      </>,
    );
    const svgs = [...container.querySelectorAll('svg.frasco')];
    expect(svgs.map((s) => s.getAttribute('data-frasco'))).toEqual(['impulso', 'grupo', 'caos', 'escudo', 'roubada']);
    expect(svgs.map((s) => s.classList.contains(`frasco-${s.getAttribute('data-frasco')}`))).toEqual([true, true, true, true, true]);
    // Formatos diferentes: o contorno (recorte do corpo) de cada um é outro.
    const corpos = svgs.map((s) => s.querySelector('clipPath path')?.getAttribute('d'));
    expect(new Set(corpos).size).toBe(5);
  });

  it('CA-2: o caos é negro e viscoso, com brilho roxo e gotas grossas', () => {
    const { container } = render(<FrascoPocao tipo="caos" />);
    const stops = [...container.querySelectorAll('linearGradient[id$="-liquido"] stop')].map((s) => s.getAttribute('stop-color'));
    expect(stops).toEqual(['#3a1763', '#110820', '#040208']);
    expect(container.querySelector('radialGradient[id$="-brilho"] stop')?.getAttribute('stop-color')).toBe('#a855ff');
    expect(container.querySelectorAll('.frasco-gota').length).toBeGreaterThanOrEqual(4);
    expect(container.querySelectorAll('.frasco-pingo').length).toBe(4);
  });

  it('CA-7: decoração, o leitor de tela não lê', () => {
    const { container } = render(<FrascoPocao tipo="impulso" />);
    const svg = container.querySelector('svg')!;
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.getAttribute('focusable')).toBe('false');
  });

  it('ids de gradiente e recorte únicos por frasco (card e confirmação ao mesmo tempo)', () => {
    const { container } = render(
      <>
        <FrascoPocao tipo="grupo" />
        <FrascoPocao tipo="grupo" tamanho="grande" />
      </>,
    );
    const ids = [...container.querySelectorAll('[id]')].map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    // Cada referência aponta para um id do próprio frasco.
    for (const svg of container.querySelectorAll('svg')) {
      const proprios = new Set([...svg.querySelectorAll('[id]')].map((e) => e.id));
      const refs = [...svg.innerHTML.matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1]);
      expect(refs.length).toBeGreaterThan(0);
      for (const r of refs) expect(proprios.has(r!)).toBe(true);
    }
    expect(container.querySelectorAll('svg')[1]!.classList.contains('frasco-grande')).toBe(true);
  });

  it('CA-9: fora da tela pausa; de volta à tela, anima', () => {
    let avisar: (visivel: boolean) => void = () => undefined;
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(cb: (e: { isIntersecting: boolean }[]) => void) {
          avisar = (v) => cb([{ isIntersecting: v }]);
        }
        observe(alvo: Element) {
          observados.push(alvo);
        }
        disconnect() {
          desligou += 1;
        }
      },
    );
    const observados: Element[] = [];
    let desligou = 0;
    const { container, unmount } = render(<FrascoPocao tipo="escudo" />);
    const svg = container.querySelector('svg')!;
    expect(observados).toEqual([svg]);
    expect(svg.classList.contains('frasco-pausado')).toBe(false);
    act(() => avisar(false));
    expect(svg.classList.contains('frasco-pausado')).toBe(true);
    act(() => avisar(true));
    expect(svg.classList.contains('frasco-pausado')).toBe(false);
    unmount();
    expect(desligou).toBe(1);
  });

  it('CA-4: com movimento reduzido o desenho é o mesmo (quem para é o CSS); as gotas extras do caos são marcadas', () => {
    const { container } = render(<FrascoPocao tipo="caos" />);
    expect(container.querySelectorAll('.frasco-gota-extra').length).toBe(3);
  });

  it('CA-4: o CSS para todas as animações do frasco e esconde as gotas extras com movimento reduzido', () => {
    const css = readFileSync(join(__dirname, '../estilos/base.css'), 'utf8');
    const inicio = css.indexOf('@media (prefers-reduced-motion: reduce) {\n  .frasco *');
    expect(inicio).toBeGreaterThan(-1);
    const bloco = css.slice(inicio, css.indexOf('\n}', inicio));
    expect(bloco).toMatch(/\.frasco \*\s*\{[^}]*animation:\s*none !important/);
    expect(bloco).toMatch(/\.frasco-gota-extra\s*\{[^}]*display:\s*none/);
  });
});
