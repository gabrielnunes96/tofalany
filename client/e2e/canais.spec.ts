import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';
import { _electron as electron, expect, test, type ElectronApplication, type Page } from '@playwright/test';
import type { FastifyInstance } from 'fastify';
import { noMenu } from './menu';

const principal = join(__dirname, '../out/main/index.js');
const CONVITE = 'convite-e2e';

let pasta: string;
let servidor: FastifyInstance;
let url: string;

test.beforeEach(async () => {
  pasta = mkdtempSync(join(tmpdir(), 'tofalando-e2e-canais-'));
  const { construirApp } = await import('../../server/dist/app.js');
  const { lerConfig } = await import('../../server/dist/config.js');
  servidor = await construirApp(lerConfig({ LOG: 'false', BANCO: ':memory:', CODIGO_CONVITE: CONVITE, TENTATIVAS_POR_MINUTO: '1000' }));
  await servidor.listen({ port: 0, host: '127.0.0.1' });
  url = `http://127.0.0.1:${(servidor.server.address() as AddressInfo).port}`;
});

test.afterEach(async () => {
  await servidor.close();
  rmSync(pasta, { recursive: true, force: true });
});

async function entrar(nome: string, criar: boolean): Promise<{ app: ElectronApplication; janela: Page }> {
  const app = await electron.launch({ args: [principal], env: { ...process.env, TOFALANDO_USER_DATA: join(pasta, nome) } });
  const janela = await app.firstWindow();
  await janela.getByLabel('Endereço do servidor').fill(url);
  await janela.getByRole('button', { name: 'Conectar' }).click();
  if (criar) {
    await janela.getByRole('button', { name: 'Tenho um convite' }).click();
    await janela.getByLabel('Código de convite').fill(CONVITE);
  }
  await janela.getByLabel('Nome de usuário').fill(nome);
  await janela.getByLabel('Senha', { exact: true }).fill('Senha-forte-1');
  if (await janela.getByLabel('Confirmar senha').count()) await janela.getByLabel('Confirmar senha').fill('Senha-forte-1');
  await janela.getByRole('button', { name: criar ? 'Criar conta' : 'Entrar' }).click();
  await expect(janela.getByRole('list', { name: 'Membros' })).toBeVisible();
  return { app, janela };
}

test('CA-12 e CA-13: membro cria e renomeia (o outro vê em menos de 2 s); só admin remove, com confirmação', async () => {
  const dono = await entrar('dono', true);
  await servidor.inject({ method: 'POST', url: '/api/auth/cadastro', payload: { convite: CONVITE, usuario: 'ana', senha: 'Senha-forte-1' } });
  const ana = await entrar('ana', false);

  const textoDono = dono.janela.getByRole('list', { name: 'Canais de texto' });
  const textoAna = ana.janela.getByRole('list', { name: 'Canais de texto' });
  await expect(textoAna).toContainText('geral');
  await expect(ana.janela.getByRole('list', { name: 'Canais de voz' })).toContainText('Sala 1');

  // A ana cria #jogos: ele abre para ela e aparece para o dono em menos de 2 s.
  await ana.janela.getByRole('button', { name: 'Criar canal de texto' }).click();
  await ana.janela.getByLabel('Nome do novo canal de texto').fill('jogos');
  await ana.janela.getByRole('button', { name: 'Criar', exact: true }).click();
  await expect(ana.janela.getByRole('heading', { name: 'jogos', exact: true })).toBeVisible();
  await expect(textoDono).toContainText('jogos', { timeout: 2000 });

  // Renomeia para #jogatina.
  await ana.janela.getByRole('button', { name: 'Renomear', exact: true }).click();
  await ana.janela.getByLabel('Novo nome do canal').fill('jogatina');
  await ana.janela.getByRole('button', { name: 'Salvar' }).click();
  await expect(textoDono).toContainText('jogatina', { timeout: 2000 });
  await expect(textoDono).not.toContainText('jogos');

  // Canal de voz também.
  await ana.janela.getByRole('button', { name: 'Criar canal de voz' }).click();
  await ana.janela.getByLabel('Nome do novo canal de voz').fill('Squad');
  await ana.janela.getByRole('button', { name: 'Criar', exact: true }).click();
  await expect(dono.janela.getByRole('list', { name: 'Canais de voz' })).toContainText('Squad', { timeout: 2000 });

  // Canal de voz também se renomeia pela barra (qualquer membro); membro não vê o "remover" de voz.
  await ana.janela.getByRole('button', { name: 'Renomear canal de voz Sala 1' }).click();
  await ana.janela.getByLabel('Novo nome do canal de voz Sala 1').fill('Sala Neon');
  await ana.janela.getByRole('button', { name: 'Salvar' }).click();
  await expect(dono.janela.getByRole('list', { name: 'Canais de voz' })).toContainText('Sala Neon', { timeout: 2000 });
  await expect(ana.janela.getByRole('button', { name: /Remover canal de voz/ })).toHaveCount(0);

  // Membro não vê "Remover canal"; o dono remove com confirmação e some para a ana.
  await expect(ana.janela.getByRole('button', { name: 'Remover canal', exact: true })).toHaveCount(0);
  await dono.janela.getByRole('button', { name: /jogatina/ }).click();
  await dono.janela.getByRole('button', { name: 'Remover canal', exact: true }).click();
  await expect(dono.janela.getByText('Remover #jogatina e todo o histórico?')).toBeVisible();
  await dono.janela.getByRole('button', { name: 'Confirmar remoção' }).click();
  await expect(textoAna).not.toContainText('jogatina', { timeout: 2000 });
  // A ana estava em #jogatina: volta para o primeiro canal de texto.
  await expect(ana.janela.getByRole('heading', { name: 'geral', exact: true })).toBeVisible();

  // Auditoria por canal (CA-50 da T8): o dono filtra pela Sala "Squad".
  await noMenu(dono.janela, 'Auditoria');
  await dono.janela.getByRole('combobox', { name: 'Canal' }).selectOption({ label: '🔊 Squad' });
  await expect(dono.janela.getByRole('list', { name: 'Registros da auditoria' })).toContainText('ana criou o canal "Squad"');

  await ana.app.close();
  await dono.app.close();
});

test('celular T5: na janela estreita, canais e membros viram gavetas; escolher um canal fecha a gaveta', async () => {
  const dono = await entrar('dono', true);
  const j = dono.janela;
  await j.setViewportSize({ width: 400, height: 800 });
  const canais = j.getByRole('list', { name: 'Canais de texto' });
  const membros = j.getByRole('list', { name: 'Membros' });
  await expect(canais).toBeHidden();
  await expect(membros).toBeHidden();
  await j.getByRole('button', { name: 'Mostrar canais' }).first().click();
  await expect(canais).toBeVisible();
  await j.screenshot({ path: join(__dirname, '../../docs/demandas/celular/prints/gaveta-canais.png') });
  await canais.getByRole('button', { name: /geral/ }).click();
  await expect(canais).toBeHidden();
  await j.getByRole('button', { name: 'Mostrar membros' }).click();
  await expect(membros).toBeVisible();
  // Tocar fora fecha.
  await j.locator('.fundo-gaveta').click({ position: { x: 10, y: 400 } });
  await expect(membros).toBeHidden();
  // Janela larga de novo: as colunas voltam.
  await j.setViewportSize({ width: 1280, height: 800 });
  await expect(canais).toBeVisible();
  await dono.app.close();
});


test('reordenar-canais CA-1, CA-2, CA-3, CA-4: o dono arrasta a AFK para o fim e sobe pelo menu; a ana vê na hora e não consegue mover', async () => {
  const dono = await entrar('dono', true);
  await servidor.inject({ method: 'POST', url: '/api/auth/cadastro', payload: { convite: CONVITE, usuario: 'ana', senha: 'Senha-forte-1' } });
  const ana = await entrar('ana', false);
  const d = dono.janela;
  for (const nome of ['AFK', 'Sala 2']) {
    await d.getByRole('button', { name: 'Criar canal de voz' }).click();
    await d.getByLabel('Nome do novo canal de voz').fill(nome);
    await d.getByRole('button', { name: 'Criar', exact: true }).click();
    await expect(d.getByRole('listitem', { name: `Sala de voz ${nome}` })).toBeVisible();
  }
  const ordem = (p: Page) =>
    p.getByRole('list', { name: 'Canais de voz' }).locator(':scope > li').evaluateAll((lis) => lis.map((li) => li.getAttribute('aria-label')!.replace('Sala de voz ', '')));
  await expect.poll(() => ordem(ana.janela)).toEqual(['Sala 1', 'AFK', 'Sala 2']);
  // CA-4: a ana (membro) não arrasta canais.
  expect(await ana.janela.getByRole('listitem', { name: 'Sala de voz AFK' }).getAttribute('draggable')).not.toBe('true');

  const sala2 = d.getByRole('listitem', { name: 'Sala de voz Sala 2' });
  const caixa = (await sala2.boundingBox())!;
  await d.getByRole('listitem', { name: 'Sala de voz AFK' }).dragTo(sala2, { targetPosition: { x: caixa.width / 2, y: caixa.height - 3 } });
  await expect.poll(() => ordem(d)).toEqual(['Sala 1', 'Sala 2', 'AFK']);
  await expect.poll(() => ordem(ana.janela), { timeout: 2000 }).toEqual(['Sala 1', 'Sala 2', 'AFK']);

  // CA-3: pelo menu do canal (clique direito); o último não tem "Mover para baixo".
  await d.getByRole('button', { name: 'Entrar no canal de voz AFK' }).click({ button: 'right' });
  const menu = d.getByRole('menu', { name: 'Opções de AFK' });
  await expect(menu.getByRole('menuitem')).toHaveText(['Mover para cima']);
  await menu.getByRole('menuitem', { name: 'Mover para cima' }).click();
  await expect.poll(() => ordem(ana.janela), { timeout: 2000 }).toEqual(['Sala 1', 'AFK', 'Sala 2']);
  // CA-4: a ana não tem o menu.
  await ana.janela.getByRole('button', { name: 'Entrar no canal de voz AFK' }).click({ button: 'right' });
  await expect(ana.janela.getByRole('menu', { name: 'Opções de AFK' })).toHaveCount(0);

  await dono.app.close();
  await ana.app.close();
});
