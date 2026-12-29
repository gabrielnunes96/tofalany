import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';
import { _electron as electron, expect, test, type ElectronApplication, type Page } from '@playwright/test';
import type { FastifyInstance } from 'fastify';
import { itensDoMenu, noMenu } from './menu';

/** relatar-bugs-e-melhorias: o membro relata e sugere, o administrador decide, e o aviso chega com o app aberto ou depois. */
const principal = join(__dirname, '../out/main/index.js');
const PRINTS = join(__dirname, '../../docs/demandas/relatar-bugs-e-melhorias/prints');
const CONVITE = 'convite-e2e';

let pasta: string;
let servidor: FastifyInstance;
let url: string;
const abertos: ElectronApplication[] = [];

test.beforeEach(async () => {
  pasta = mkdtempSync(join(tmpdir(), 'tofalando-e2e-envios-'));
  mkdirSync(PRINTS, { recursive: true });
  const { construirApp } = await import('../../server/dist/app.js');
  const { lerConfig } = await import('../../server/dist/config.js');
  servidor = await construirApp(lerConfig({ LOG: 'false', BANCO: ':memory:', CODIGO_CONVITE: CONVITE, TENTATIVAS_POR_MINUTO: '1000' }));
  await servidor.listen({ port: 0, host: '127.0.0.1' });
  url = `http://127.0.0.1:${(servidor.server.address() as AddressInfo).port}`;
});

test.afterEach(async () => {
  await Promise.all(abertos.splice(0).map((a) => a.close().catch(() => undefined)));
  await servidor.close();
  rmSync(pasta, { recursive: true, force: true });
});

/** WAV mono de 8 bits, 8 kHz, 1 segundo de silêncio. */
function wav(): Buffer {
  const n = 8000;
  const b = Buffer.alloc(44 + n, 128);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + n, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(8000, 24);
  b.writeUInt32LE(8000, 28);
  b.writeUInt16LE(1, 32);
  b.writeUInt16LE(8, 34);
  b.write('data', 36);
  b.writeUInt32LE(n, 40);
  return b;
}

async function abrir(usuario: string): Promise<{ app: ElectronApplication; j: Page }> {
  const app = await electron.launch({ args: [principal], env: { ...process.env, TOFALANDO_USER_DATA: join(pasta, usuario) } });
  abertos.push(app);
  return { app, j: await app.firstWindow() };
}

async function entrar(usuario: string) {
  const r = await servidor.inject({ method: 'POST', url: '/api/auth/cadastro', payload: { convite: CONVITE, usuario, senha: 'Senha-forte-1' } });
  expect(r.statusCode, `cadastro de ${usuario}`).toBe(201);
  const { app, j } = await abrir(usuario);
  await j.getByLabel('Endereço do servidor').fill(url);
  await j.getByRole('button', { name: 'Conectar' }).click();
  await j.getByLabel('Nome de usuário').fill(usuario);
  await j.getByLabel('Senha', { exact: true }).fill('Senha-forte-1');
  await j.getByRole('button', { name: 'Entrar' }).click();
  await expect(j.getByTestId('usuario-logado')).toHaveText(`Olá, ${usuario}`);
  return { app, j };
}

const foto = async (j: Page, nome: string) => {
  await j.waitForTimeout(400);
  await j.screenshot({ path: join(PRINTS, nome) });
};

test('relatar bug, sugerir melhoria e áudio, decidir e receber o aviso', async () => {
  test.setTimeout(120_000);
  const { j: dono } = await entrar('dono');
  const { app: appAna, j: ana } = await entrar('ana');
  expect((await itensDoMenu(ana)).some((i) => i.startsWith('Bugs e sugestões'))).toBe(false);

  // CA-1, CA-7: um bug (em análise, sem pontos) e uma melhoria (paga na hora).
  await noMenu(ana, 'Relatar bug ou sugerir');
  const relatar = async (texto: string, botao: string) => {
    await ana.locator('#relato-texto').fill(texto);
    await ana.getByRole('button', { name: botao }).click();
  };
  await relatar('O botão de mutar não volta depois que eu saio da sala.', 'Enviar bug');
  await expect(ana.getByRole('status').filter({ hasText: 'Bug enviado' })).toBeVisible();
  await expect(ana.getByTestId('saldo-painel')).toHaveText('0');
  await ana.getByRole('radio', { name: /Melhoria/ }).check();
  await relatar('Um tema de praia para o verão.', 'Enviar sugestão');
  await expect(ana.getByTestId('saldo-painel')).toHaveText('50');
  await expect(ana.getByRole('list', { name: 'Meus envios' }).getByRole('listitem')).toHaveCount(2);
  await foto(ana, 'relatar.png');

  // O contador do administrador sobe na hora; confirmar o bug paga e avisa (CA-3).
  await expect(dono.getByTestId('envios-pendentes')).toHaveText('1');
  await dono.getByRole('button', { name: 'Menu', exact: true }).click();
  await foto(dono, 'contador.png');
  await dono.locator('#menu-usuario').getByRole('button', { name: /Bugs e sugestões/ }).click();
  const pendentes = dono.getByRole('list', { name: 'Esperando decisão' });
  await pendentes.getByRole('button', { name: 'Confirmar bug' }).click();
  await expect(ana.getByRole('dialog', { name: 'Bug confirmado!' })).toContainText('Você ganhou 800 pontos');
  await foto(ana, 'aviso-confirmado.png');
  await ana.getByRole('button', { name: 'Entendi' }).click();
  await expect(ana.getByTestId('saldo-painel')).toHaveText('850');
  await expect(dono.getByTestId('envios-pendentes')).toHaveCount(0);

  // CA-13: o áudio sugerido fica pendente, fora da loja; a lista aberta do administrador recarrega sozinha.
  await noMenu(ana, 'Loja');
  await ana.getByLabel('Nome do áudio').fill('Trovão');
  await ana.getByLabel('Arquivo de áudio').setInputFiles({ name: 'trovao.wav', mimeType: 'audio/wav', buffer: wav() });
  await ana.getByRole('button', { name: 'Sugerir áudio' }).click();
  await expect(ana.getByRole('list', { name: 'Áudios que você sugeriu' })).toContainText('Pendente');
  await expect(ana.getByRole('heading', { name: 'Trovão', level: 3 })).toHaveCount(0);
  await ana.locator('.sugerir-audio').scrollIntoViewIfNeeded();
  await foto(ana, 'sugerir-audio.png');

  // CA-14: aprovado como raro, avisa e entra à venda; com 850 pontos dá para comprar.
  await pendentes.getByLabel('Raridade de Trovão').selectOption('raro');
  await foto(dono, 'administrador.png');
  await pendentes.getByRole('button', { name: 'Aprovar' }).click();
  await expect(ana.getByRole('dialog', { name: 'Áudio aprovado!' })).toBeVisible();
  await ana.keyboard.press('Escape');
  await expect(ana.getByRole('heading', { name: 'Trovão', level: 3 })).toBeVisible();
  await ana.getByRole('button', { name: 'Comprar por 300 pontos' }).and(ana.locator('.loja-audio button')).click();
  await ana.getByRole('button', { name: 'Comprar', exact: true }).click();
  await expect(ana.getByTestId('saldo-painel')).toHaveText('550');
  await expect(ana.getByRole('list', { name: 'Extrato' })).toContainText('Bug confirmado');

  // CA-6: negado com a mensagem enquanto o app da ana está fechado; ela vê ao abrir, uma vez só.
  await noMenu(ana, 'Relatar bug ou sugerir');
  await relatar('A minha internet caiu ontem.', 'Enviar bug');
  await expect(dono.getByTestId('envios-pendentes')).toHaveText('1');
  await appAna.close();
  await pendentes.getByLabel('Mensagem para ana (opcional)').fill('Isso foi a sua internet, não o app.');
  await pendentes.getByRole('button', { name: 'Negar' }).click();
  await expect(dono.getByRole('status').filter({ hasText: 'Bug negado' })).toBeVisible();
  const volta = await abrir('ana');
  const aviso = volta.j.getByRole('dialog', { name: 'Bug não confirmado' });
  await expect(aviso).toContainText('Isso foi a sua internet, não o app.');
  await foto(volta.j, 'aviso-negado.png');
  const visto = volta.j.waitForResponse((r) => r.url().endsWith('/visto'));
  await volta.j.getByRole('button', { name: 'Entendi' }).click();
  expect((await visto).status()).toBe(204);
  await volta.app.close();
  const denovo = await abrir('ana');
  await expect(denovo.j.getByTestId('usuario-logado')).toHaveText('Olá, ana');
  await denovo.j.waitForTimeout(500);
  await expect(denovo.j.getByTestId('aviso-envio')).toHaveCount(0);
});
