import { describe, expect, it, vi } from 'vitest';

vi.mock('electron', () => ({ app: {} }));
const { conviteDosArgumentos, prepararLinks } = await import('./deeplink');
const { app } = await import('electron');

describe('conviteDosArgumentos', () => {
  it('acha o link válido entre os argumentos (Linux/Windows)', () => {
    const argv = ['/usr/bin/tofalany', '--no-sandbox', 'tofalany://convite?servidor=http%3A%2F%2F100.64.0.1%3A3000&codigo=turma-2026'];
    expect(conviteDosArgumentos(argv)).toEqual({ servidor: 'http://100.64.0.1:3000', codigo: 'turma-2026' });
  });
  it('ignora argumentos comuns e links inválidos', () => {
    expect(conviteDosArgumentos(['/usr/bin/tofalany', '.'])).toBeUndefined();
    expect(conviteDosArgumentos(['tofalany://convite?servidor=ftp://x&codigo=turma-2026'])).toBeUndefined();
  });
});

describe('instância única (bug-app-nao-reabre-apos-atualizar)', () => {
  it('outra instância aberta: avisa antes de sair (o log registra), sem abrir janela', () => {
    const exit = vi.fn();
    Object.assign(app, { requestSingleInstanceLock: () => false, exit });
    const aoRecusar = vi.fn();
    const links = prepararLinks(vi.fn(), vi.fn(), aoRecusar);
    expect(links.principal).toBe(false);
    expect(aoRecusar).toHaveBeenCalledTimes(1);
    expect(exit).toHaveBeenCalledWith(0);
    expect(aoRecusar.mock.invocationCallOrder[0]).toBeLessThan(exit.mock.invocationCallOrder[0]!);
  });
});
