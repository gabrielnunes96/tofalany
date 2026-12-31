import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';
import { _electron as electron, expect, test, type ElectronApplication, type Page } from '@playwright/test';
import type { FastifyInstance } from 'fastify';
import { noMenu, secaoConfig, fecharConfig } from './menu';

const principal = join(__dirname, '../out/main/index.js');
const CONVITE = 'convite-e2e';
/** Prints das telas principais, para conferir a olho (ficam em docs/demandas/.../prints). */
const PRINTS = join(__dirname, '../../docs/demandas/to-falando-v1/prints');
const print = (janela: Page, nome: string) => janela.screenshot({ path: join(PRINTS, `${nome}.png`) });
const PRINTS_AFK = join(__dirname, '../../docs/demandas/mover-e-afk/prints');

// O indicador de fala vem da detecção do LiveKit, que fica lenta com a máquina carregada (suíte inteira):
// uma repetição em caso de falha (registrado para a T23).
test.describe.configure({ retries: 1 });

let pasta: string;
/** Apps abertos no teste; os que sobrarem (teste que falhou no meio) são fechados no afterEach. */
const abertos: ElectronApplication[] = [];
let servidor: FastifyInstance;
let url: string;

const LIVEKIT_HTTP = 'http://127.0.0.1:7880';
const CONTEINER = 'tofalany-livekit-e2e';
let subiuLivekit = false;

async function livekitNoAr(): Promise<boolean> {
  try {
    return (await fetch(LIVEKIT_HTTP, { signal: AbortSignal.timeout(1000) })).ok;
  } catch {
    return false;
  }
}

// LiveKit em modo dev (chaves devkey/secret) no Docker; reaproveita um que já esteja no ar.
test.beforeAll(async () => {
  test.setTimeout(60_000);
  if (await livekitNoAr()) return;
  execFileSync('docker', ['run', '-d', '--rm', '--name', CONTEINER, '-p', '7880:7880', '-p', '7881:7881', '-p', '7882:7882/udp', 'livekit/livekit-server:v1.13.11', '--dev', '--bind', '0.0.0.0', '--node-ip', '127.0.0.1']);
  subiuLivekit = true;
  for (let i = 0; i < 40 && !(await livekitNoAr()); i++) await new Promise((r) => setTimeout(r, 250));
});

test.afterAll(() => {
  if (subiuLivekit) execFileSync('docker', ['stop', CONTEINER]);
});

test.beforeEach(async () => {
  pasta = mkdtempSync(join(tmpdir(), 'tofalando-e2e-voz-'));
  const { construirApp } = await import('../../server/dist/app.js');
  const { lerConfig } = await import('../../server/dist/config.js');
  servidor = await construirApp(
    lerConfig({
      LOG: 'false',
      BANCO: ':memory:',
      CODIGO_CONVITE: CONVITE,
      TENTATIVAS_POR_MINUTO: '1000',
      LIVEKIT_URL: 'ws://127.0.0.1:7880',
      LIVEKIT_API_KEY: 'devkey',
      LIVEKIT_API_SECRET: 'secret',
      // Offline/saída da voz em 1,5 s (o padrão de 30 s deixaria os testes lentos).
      CARENCIA_OFFLINE_MS: '1500',
      // Backlog v2, item 14: yt-dlp falso (sem internet: um tom de 440 Hz).
      MUSICA_YTDLP: join(__dirname, 'falsos/yt-dlp'),
    }),
  );
  await servidor.listen({ port: 0, host: '127.0.0.1' });
  url = `http://127.0.0.1:${(servidor.server.address() as AddressInfo).port}`;
});

test.afterEach(async () => {
  await Promise.all(abertos.splice(0).map((a) => a.close().catch(() => undefined)));
  await servidor.close();
  rmSync(pasta, { recursive: true, force: true });
});

async function abrirApp(nome: string): Promise<{ app: ElectronApplication; janela: Page }> {
  const app = await electron.launch({ args: [principal], env: { ...process.env, TOFALANDO_USER_DATA: join(pasta, nome), TOFALANDO_MIDIA_FALSA: '1' } });
  abertos.push(app);
  return { app, janela: await app.firstWindow() };
}

async function entrar(nome: string, criar: boolean): Promise<{ app: ElectronApplication; janela: Page }> {
  const { app, janela } = await abrirApp(nome);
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

test('audios-na-loja CA-3, CA-5, CA-8: o administrador cadastra um áudio raro; a ana compra na loja, toca em Meus sons e o dono ouve', async () => {
  test.setTimeout(120_000);
  const dono = await entrar('dono', true);
  const r = await servidor.inject({ method: 'POST', url: '/api/auth/cadastro', payload: { convite: CONVITE, usuario: 'ana', senha: 'Senha-forte-1' } });
  const anaId = (r.json() as { usuario: { id: number } }).usuario.id;
  const { creditar } = await import('../../server/dist/dominio/loja.js');
  creditar(servidor.banco as Parameters<typeof creditar>[0], anaId, 350, null);
  const ana = await entrar('ana', false);
  const j = dono.janela;

  // Administração → Áudios da loja (só o administrador da instalação).
  await noMenu(j, 'Áudios da loja');
  await j.getByLabel('Nome do áudio').fill('Trovão');
  await j.getByLabel('Raridade', { exact: true }).selectOption('raro');
  await j.getByLabel('Arquivo de áudio').setInputFiles({ name: 'trovao.wav', mimeType: 'audio/wav', buffer: wavTom(1) });
  await j.getByRole('button', { name: 'Cadastrar na loja' }).click();
  await expect(j.getByRole('status')).toContainText('"Trovão" está na loja.');
  await j.getByRole('button', { name: 'Voltar' }).click();

  // CA-3/CA-5: a ana vê o áudio com a raridade e compra.
  await noMenu(ana.janela, 'Loja');
  const item = ana.janela.locator('li.loja-audio', { has: ana.janela.getByRole('heading', { name: 'Trovão' }) });
  await expect(item).toContainText('Raro');
  await item.getByRole('button', { name: 'Comprar por 300 pontos' }).click();
  await ana.janela.getByRole('dialog', { name: 'Confirmar compra' }).getByRole('button', { name: 'Comprar' }).click();
  await expect(item).toContainText('Comprado');
  await expect(ana.janela.getByTestId('saldo-loja')).toHaveText('50 pontos');
  await item.scrollIntoViewIfNeeded();
  await ana.janela.screenshot({ path: join(__dirname, '../../docs/demandas/audios-na-loja/prints/loja-audio-comprado.png') });
  await ana.janela.getByRole('button', { name: 'Voltar' }).click();

  // CA-8: na voz, a ana toca em Meus sons; o dono (que também tem, como administrador) ouve e vê quem tocou.
  await j.getByRole('button', { name: 'Criar canal de voz' }).click();
  await j.getByLabel('Nome do novo canal de voz').fill('Papo');
  await j.getByRole('button', { name: 'Criar', exact: true }).click();
  for (const p of [dono, ana]) {
    await p.janela.getByRole('button', { name: 'Entrar no canal de voz Papo' }).click();
    await expect(p.janela.getByRole('region', { name: 'Conexão de voz' })).toContainText('Voz conectada', { timeout: 15_000 });
  }
  await ana.janela.getByRole('button', { name: 'Tocar sons' }).click();
  const painel = ana.janela.getByRole('region', { name: 'Soundboard' });
  await painel.getByRole('button', { name: 'Trovão (Raro)' }).click();
  await expect(j.locator('.aviso-som')).toHaveText('🔊 ana tocou Trovão');
  await expect.poll(() => j.evaluate(() => document.documentElement.dataset.somSoundboard ?? '')).toMatch(/^audio-\d+:/);
  await ana.janela.screenshot({ path: join(__dirname, '../../docs/demandas/audios-na-loja/prints/meus-sons.png') });

  await dono.app.close();
  await ana.app.close();
});

const ocioso = (app: ElectronApplication, segundos: number | undefined) =>
  app.evaluate((_e, s) => (globalThis as unknown as { __ociosoSegundos: (s: number | undefined) => void }).__ociosoSegundos(s), segundos);

test('CA-20, CA-49: dois apps no canal de voz; um ouve o outro, o indicador de fala acende e a auditoria registra', async () => {
  test.setTimeout(90_000);
  const dono = await entrar('dono', true);
  await servidor.inject({ method: 'POST', url: '/api/auth/cadastro', payload: { convite: CONVITE, usuario: 'ana', senha: 'Senha-forte-1' } });
  const ana = await entrar('ana', false);

  await dono.janela.getByRole('button', { name: 'Criar canal de voz' }).click();
  await dono.janela.getByLabel('Nome do novo canal de voz').fill('Papo');
  await dono.janela.getByRole('button', { name: 'Criar', exact: true }).click();
  // O microfone falso é um apito: o RNNoise o abafa e a detecção de voz quase não abre. Sem supressão, ele passa.
  await noMenu(dono.janela, 'Configurações');
  await dono.janela.getByLabel('Supressão de ruído').uncheck();
  await fecharConfig(dono.janela);

  for (const p of [dono, ana]) {
    await p.janela.getByRole('button', { name: 'Entrar no canal de voz Papo' }).click();
    await expect(p.janela.getByRole('region', { name: 'Conexão de voz' })).toContainText('Voz conectada', { timeout: 15_000 });
  }
  const naVozDaAna = ana.janela.getByRole('list', { name: 'Na voz em Papo' });
  await expect(naVozDaAna.getByRole('listitem')).toHaveCount(2);
  await expect(dono.janela.getByRole('button', { name: 'Papo, você está aqui' })).toBeVisible();

  // A ana recebe o áudio do dono (faixa assinada) e vê o indicador de fala dele (o microfone falso apita).
  await expect(ana.janela.locator('[data-testid="audios-voz"] audio')).toHaveCount(1, { timeout: 15_000 });
  // O portão do dono abre na hora; o "falando" depende da detecção do LiveKit, mais lenta sob carga.
  await expect(dono.janela.getByRole('img', { name: 'Transmitindo' })).toBeVisible({ timeout: 10_000 });
  await expect(naVozDaAna.getByRole('listitem', { name: 'dono, falando' })).toBeVisible({ timeout: 25_000 });
  await print(ana.janela, 'T14-voz-ana-ve-dono-falando');
  await print(dono.janela, 'T14-voz-dono-conectado');

  await ana.janela.getByRole('button', { name: 'Sair da voz' }).click();
  await expect(dono.janela.getByRole('list', { name: 'Na voz em Papo' }).getByRole('listitem')).toHaveCount(1);
  await expect(dono.janela.locator('[data-testid="audios-voz"] audio')).toHaveCount(0, { timeout: 15_000 });

  // Trocar de canal: a ana vê o dono no canal novo e o antigo fica vazio.
  await dono.janela.getByRole('button', { name: 'Criar canal de voz' }).click();
  await dono.janela.getByLabel('Nome do novo canal de voz').fill('Jogo');
  await dono.janela.getByRole('button', { name: 'Criar', exact: true }).click();
  await dono.janela.getByRole('button', { name: 'Entrar no canal de voz Jogo' }).click();
  await expect(dono.janela.getByRole('button', { name: 'Jogo, você está aqui' })).toBeVisible({ timeout: 15_000 });
  await expect(ana.janela.getByRole('list', { name: 'Na voz em Jogo' }).getByRole('listitem')).toHaveCount(1);
  await expect(ana.janela.getByRole('list', { name: 'Na voz em Papo' })).toHaveCount(0);

  const registros = servidor.banco.prepare("SELECT tipo, detalhes FROM auditoria WHERE tipo LIKE 'voz_%' ORDER BY id").all() as { tipo: string; detalhes: string }[];
  expect(registros.map((r) => [r.tipo, JSON.parse(r.detalhes).canalNome])).toEqual([
    ['voz_entrou', 'Papo'],
    ['voz_entrou', 'Papo'],
    ['voz_saiu', 'Papo'],
    ['voz_saiu', 'Papo'],
    ['voz_entrou', 'Jogo'],
  ]);

  await dono.app.close();
  await ana.app.close();
});

test('mover-e-afk CA-2, CA-3, CA-6, CA-9, CA-12: mover pelo menu e arrastando, desconectar e AFK por inatividade', async () => {
  test.setTimeout(150_000);
  const dono = await entrar('dono', true);
  for (const nome of ['Papo', 'Jogo', 'Descanso']) {
    await dono.janela.getByRole('button', { name: 'Criar canal de voz' }).click();
    await dono.janela.getByLabel('Nome do novo canal de voz').fill(nome);
    await dono.janela.getByRole('button', { name: 'Criar', exact: true }).click();
    await expect(dono.janela.getByRole('button', { name: `Entrar no canal de voz ${nome}` })).toBeVisible();
  }
  // AFK de 5 min no Descanso (a tela de Editar servidor tem teste próprio); a ana entra depois e já recebe no "olá".
  servidor.banco
    .prepare("UPDATE comunidades SET afk_canal_id = (SELECT id FROM canais WHERE nome = 'Descanso'), afk_minutos = 5 WHERE id = (SELECT comunidade_id FROM canais WHERE nome = 'Descanso')")
    .run();
  await servidor.inject({ method: 'POST', url: '/api/auth/cadastro', payload: { convite: CONVITE, usuario: 'ana', senha: 'Senha-forte-1' } });
  const ana = await entrar('ana', false);
  await expect(ana.janela.getByRole('button', { name: 'Entrar no canal de voz Descanso' })).toBeVisible();

  for (const p of [dono, ana]) {
    await p.janela.getByRole('button', { name: 'Entrar no canal de voz Papo' }).click();
    await expect(p.janela.getByRole('region', { name: 'Conexão de voz' })).toContainText('Voz conectada', { timeout: 15_000 });
  }
  await expect(dono.janela.getByRole('list', { name: 'Na voz em Papo' }).getByRole('listitem')).toHaveCount(2);

  // CA-3: "Mover para…" no menu da pessoa; a ana troca de sala sozinha e vê quem moveu.
  await dono.janela.getByRole('list', { name: 'Na voz em Papo' }).getByRole('listitem', { name: /^ana/ }).click({ button: 'right' });
  await dono.janela.getByRole('menuitem', { name: 'Mover para…' }).click();
  await dono.janela.getByRole('menuitem', { name: 'Jogo' }).click();
  await expect(ana.janela.getByRole('button', { name: 'Jogo, você está aqui' })).toBeVisible({ timeout: 15_000 });
  await expect(ana.janela.getByText('dono moveu você para Jogo.')).toBeVisible();
  await expect(ana.janela.getByRole('region', { name: 'Conexão de voz' })).toContainText('Voz conectada', { timeout: 15_000 });
  await expect(dono.janela.getByRole('list', { name: 'Na voz em Jogo' }).getByRole('listitem')).toHaveCount(1);

  // CA-2: arrastar a ana da lista do Jogo para o Papo (limite: 1 movimento a cada 3 s por pessoa).
  await dono.janela.waitForTimeout(3200);
  await dono.janela
    .getByRole('list', { name: 'Na voz em Jogo' })
    .getByRole('listitem', { name: /^ana/ })
    .dragTo(dono.janela.getByRole('button', { name: 'Papo, você está aqui' }));
  await expect(ana.janela.getByRole('button', { name: 'Papo, você está aqui' })).toBeVisible({ timeout: 15_000 });
  await expect(dono.janela.getByRole('list', { name: 'Na voz em Papo' }).getByRole('listitem')).toHaveCount(2);
  // CA-2: o microfone continua como estava (aberto).
  await expect(ana.janela.getByRole('button', { name: 'Mutar microfone' })).toHaveAttribute('aria-pressed', 'false');
  await dono.janela.screenshot({ path: join(PRINTS_AFK, 'arrastar.png') });

  // CA-6: desconectar da chamada.
  await dono.janela.waitForTimeout(3200);
  await dono.janela.getByRole('list', { name: 'Na voz em Papo' }).getByRole('listitem', { name: /^ana/ }).click({ button: 'right' });
  await dono.janela.getByRole('menuitem', { name: 'Desconectar da chamada' }).click();
  await expect(ana.janela.getByText('dono desconectou você da chamada.')).toBeVisible({ timeout: 15_000 });
  await expect(ana.janela.getByRole('region', { name: 'Conexão de voz' })).not.toContainText('Voz conectada');
  await expect(ana.janela.getByRole('button', { name: 'Entrar no canal de voz Papo' })).toBeVisible();
  await expect(dono.janela.getByRole('list', { name: 'Na voz em Papo' }).getByRole('listitem')).toHaveCount(1);

  // CA-9: a ana volta, fica 5 min sem mexer e sem falar (simulado) e vai para a AFK sozinha.
  await ana.janela.getByRole('button', { name: 'Entrar no canal de voz Papo' }).click();
  await expect(ana.janela.getByRole('region', { name: 'Conexão de voz' })).toContainText('Voz conectada', { timeout: 15_000 });
  await ocioso(ana.app, 400);
  await ana.janela.evaluate(() => (window as unknown as { __adiantarRelogioAfk: (ms: number) => void }).__adiantarRelogioAfk(10 * 60_000));
  await expect(ana.janela.getByRole('button', { name: 'Descanso, você está aqui' })).toBeVisible({ timeout: 30_000 });
  await expect(ana.janela.getByText('Você foi para a sala de AFK por inatividade.')).toBeVisible();
  await expect(dono.janela.getByRole('list', { name: 'Na voz em Descanso' }).getByRole('listitem')).toHaveCount(1);

  // CA-12: na AFK, mudo e sem desmutar.
  const mutar = ana.janela.getByRole('button', { name: 'Mutar microfone' });
  await expect(mutar).toHaveAttribute('aria-pressed', 'true', { timeout: 15_000 });
  await mutar.click();
  await expect(ana.janela.getByText('Na sala de AFK ninguém fala. Entre em outra sala para falar.')).toBeVisible();
  await expect(mutar).toHaveAttribute('aria-pressed', 'true');
  await ana.janela.screenshot({ path: join(PRINTS_AFK, 'na-afk.png') });

  const tipos = (servidor.banco.prepare("SELECT tipo FROM auditoria WHERE tipo IN ('voz_movido', 'voz_desconectado', 'voz_afk') ORDER BY id").all() as { tipo: string }[]).map((r) => r.tipo);
  expect(tipos).toEqual(['voz_movido', 'voz_movido', 'voz_desconectado', 'voz_afk']);

  await ocioso(ana.app, undefined);
  await dono.app.close();
  await ana.app.close();
});

test('afk-assistindo-transmissao CA-1, CA-4: assistindo à transmissão fica na sala; fechou, vai para a AFK', async () => {
  test.skip(!!globalThis.process['env'].TOFALANDO_E2E_ISOLADO, 'captura de tela: rode com npm run test:e2e:desktop');
  test.setTimeout(150_000);
  const dono = await entrar('dono', true);
  for (const nome of ['Papo', 'Descanso']) {
    await dono.janela.getByRole('button', { name: 'Criar canal de voz' }).click();
    await dono.janela.getByLabel('Nome do novo canal de voz').fill(nome);
    await dono.janela.getByRole('button', { name: 'Criar', exact: true }).click();
    await expect(dono.janela.getByRole('button', { name: `Entrar no canal de voz ${nome}` })).toBeVisible();
  }
  // AFK de 5 min no Descanso; a ana entra depois e já recebe no "olá".
  servidor.banco
    .prepare("UPDATE comunidades SET afk_canal_id = (SELECT id FROM canais WHERE nome = 'Descanso'), afk_minutos = 5 WHERE id = (SELECT comunidade_id FROM canais WHERE nome = 'Descanso')")
    .run();
  await servidor.inject({ method: 'POST', url: '/api/auth/cadastro', payload: { convite: CONVITE, usuario: 'ana', senha: 'Senha-forte-1' } });
  const ana = await entrar('ana', false);
  for (const p of [dono, ana]) {
    await p.janela.getByRole('button', { name: 'Entrar no canal de voz Papo' }).click();
    await expect(p.janela.getByRole('region', { name: 'Conexão de voz' })).toContainText('Voz conectada', { timeout: 15_000 });
  }

  // O dono transmite e a ana assiste.
  await dono.janela.getByRole('button', { name: 'Transmitir tela', exact: true }).click();
  const seletor = dono.janela.getByRole('dialog', { name: 'Transmitir tela' });
  await expect(seletor.getByRole('region', { name: 'Telas' }).getByRole('button').first()).toBeVisible({ timeout: 15_000 });
  await seletor.getByRole('region', { name: 'Telas' }).getByRole('button').first().click();
  await expect(dono.janela.getByRole('region', { name: 'Sua transmissão' })).toBeVisible({ timeout: 15_000 });
  const aviso = ana.janela.getByRole('region', { name: 'Transmissão de dono' });
  await expect(aviso.getByRole('button', { name: 'Assistir' })).toBeEnabled({ timeout: 15_000 });
  await aviso.getByRole('button', { name: 'Assistir' }).click();
  await expect(ana.janela.getByLabel('Tela de dono')).toBeVisible({ timeout: 15_000 });

  // CA-1: parada e calada pelo tempo da AFK (simulado), assistindo: passa mais de uma conferência (15 s) e fica no Papo.
  await ocioso(ana.app, 400);
  await ana.janela.evaluate(() => (window as unknown as { __adiantarRelogioAfk: (ms: number) => void }).__adiantarRelogioAfk(10 * 60_000));
  await ana.janela.waitForTimeout(20_000);
  await expect(ana.janela.getByRole('button', { name: 'Papo, você está aqui' })).toBeVisible();

  // CA-4: fechou a transmissão: vai para a AFK na conferência seguinte, com o aviso de sempre.
  await ana.janela.getByRole('region', { name: 'Transmissão de dono' }).getByRole('button', { name: 'Fechar' }).first().click();
  await expect(ana.janela.getByRole('button', { name: 'Descanso, você está aqui' })).toBeVisible({ timeout: 30_000 });
  await expect(ana.janela.getByText('Você foi para a sala de AFK por inatividade.')).toBeVisible();

  await ocioso(ana.app, undefined);
  await dono.app.close();
  await ana.app.close();
});

test('celular CA-14: quem está na voz chama alguém pelo menu da pessoa; ela entra pelo aviso', async () => {
  test.setTimeout(90_000);
  const dono = await entrar('dono', true);
  await servidor.inject({ method: 'POST', url: '/api/auth/cadastro', payload: { convite: CONVITE, usuario: 'ana', senha: 'Senha-forte-1' } });
  const ana = await entrar('ana', false);
  await dono.janela.getByRole('button', { name: 'Criar canal de voz' }).click();
  await dono.janela.getByLabel('Nome do novo canal de voz').fill('Papo');
  await dono.janela.getByRole('button', { name: 'Criar', exact: true }).click();
  await dono.janela.getByRole('button', { name: 'Entrar no canal de voz Papo' }).click();
  await expect(dono.janela.getByRole('region', { name: 'Conexão de voz' })).toContainText('Voz conectada', { timeout: 15_000 });
  await dono.janela.getByRole('list', { name: 'Membros' }).getByRole('listitem', { name: /^ana/ }).click({ button: 'right' });
  await dono.janela.getByRole('menuitem', { name: 'Chamar para a voz' }).click();
  const aviso = ana.janela.locator('.aviso-chamado');
  await expect(aviso).toContainText('dono está te chamando na sala Papo', { timeout: 10_000 });
  // chamar-tocando (RN-5): quem chamou vê "Chamando…" com Cancelar até a pessoa atender.
  await expect(dono.janela.locator('.aviso-chamado.chamando')).toContainText('Chamando ana…');
  await aviso.getByRole('button', { name: 'Entrar' }).click();
  await expect(ana.janela.getByRole('button', { name: 'Papo, você está aqui' })).toBeVisible({ timeout: 15_000 });
  await expect(dono.janela.locator('.aviso-chamado.chamando')).toHaveCount(0);
  await expect(aviso).toHaveCount(0);
  await dono.app.close();
  await ana.app.close();
});

/** Nível (dBFS, pico em ~1 s) do que o retorno do teste de microfone está tocando; -200 se não toca. */
async function nivelDoRetorno(j: Page): Promise<number> {
  return j.evaluate(async () => {
    const sonda = (globalThis as { __retornoTeste?: { tocando(): boolean; picoDb(): number } }).__retornoTeste;
    if (!sonda?.tocando()) return -200;
    let pico = -200;
    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 50));
      pico = Math.max(pico, sonda.picoDb());
    }
    return pico;
  });
}

test('CA-25, CA-28, CA-30: teste de microfone com RNNoise, troca de microfone na chamada e escolhas guardadas', async () => {
  test.setTimeout(120_000);
  const dono = await entrar('dono', true);
  await servidor.inject({ method: 'POST', url: '/api/auth/cadastro', payload: { convite: CONVITE, usuario: 'ana', senha: 'Senha-forte-1' } });
  const ana = await entrar('ana', false);
  const j = dono.janela;

  // CA-28: o medidor se mexe com o microfone (falso, que apita) e a supressão forte carrega no app empacotado.
  await noMenu(j, 'Configurações');
  // O apito do microfone falso é baixo: sem o ganho automático (desligado por padrão desde 07/11), o RNNoise o apaga.
  await j.getByLabel('Controle automático de ganho').check();
  await j.getByRole('button', { name: 'Testar microfone' }).click();
  await expect(j.getByRole('status').filter({ hasText: 'Supressão de ruído' })).toContainText('forte (RNNoise)', { timeout: 10_000 });
  const medidor = j.getByRole('meter', { name: 'Nível do microfone' });
  await expect.poll(async () => Number(await medidor.getAttribute('aria-valuenow')), { timeout: 10_000 }).toBeGreaterThan(-90);
  // teste-de-microfone (CA-3): fora da sala, o retorno toca com som.
  await expect.poll(() => nivelDoRetorno(j), { timeout: 10_000 }).toBeGreaterThan(-90);
  await print(j, 'T15-configuracoes-teste-microfone');
  await j.getByRole('button', { name: 'Parar teste' }).click();
  await fecharConfig(j);

  // Na chamada, troca o microfone (e desliga o eco): continua conectado e a ana continua ouvindo.
  await j.getByRole('button', { name: 'Criar canal de voz' }).click();
  await j.getByLabel('Nome do novo canal de voz').fill('Papo');
  await j.getByRole('button', { name: 'Criar', exact: true }).click();
  for (const p of [dono, ana]) {
    await p.janela.getByRole('button', { name: 'Entrar no canal de voz Papo' }).click();
    await expect(p.janela.getByRole('region', { name: 'Conexão de voz' })).toContainText('Voz conectada', { timeout: 15_000 });
  }
  await expect(ana.janela.locator('[data-testid="audios-voz"] audio')).toHaveCount(1, { timeout: 15_000 });
  await noMenu(j, 'Configurações');
  // Em chamada, o teste de som me deixa mudo e sem áudio (eu me ouço; ninguém me ouve testando).
  await j.getByRole('button', { name: 'Testar microfone' }).click();
  const status = j.getByRole('status').filter({ hasText: 'Você está se ouvindo' });
  await expect(status).toBeVisible({ timeout: 10_000 });
  await expect(j.getByRole('button', { name: 'Mutar microfone' })).toHaveAttribute('aria-pressed', 'true');
  await expect(j.getByRole('button', { name: 'Desligar áudio' })).toHaveAttribute('aria-pressed', 'true');
  // teste-de-microfone (item 53, CA-4): dentro da sala, o microfone do teste tem sinal e o retorno toca com som.
  await expect.poll(async () => Number(await medidor.getAttribute('aria-valuenow')), { timeout: 10_000 }).toBeGreaterThan(-90);
  await expect.poll(() => nivelDoRetorno(j), { timeout: 10_000 }).toBeGreaterThan(-90);
  const emUso = await status.getAttribute('data-dispositivo');
  const entradas = await j.getByLabel('Microfone', { exact: true }).locator('option').evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value).filter(Boolean));
  const escolhida = entradas.find((id) => id !== emUso);
  expect(escolhida, `o Chromium falso deveria ter mais de um microfone (em uso: ${emUso}, lista: ${entradas.join(', ')})`).toBeTruthy();
  await j.getByLabel('Microfone', { exact: true }).selectOption(escolhida!);
  // O teste (e a chamada) passou a usar o microfone escolhido (troca a quente, sem sair da voz).
  await expect(status).toHaveAttribute('data-dispositivo', escolhida!, { timeout: 10_000 });
  await print(j, 'T15-troca-microfone-na-chamada');
  const saidas = await j.getByLabel('Saída de áudio').locator('option').evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value).filter(Boolean));
  if (saidas.length > 0) await j.getByLabel('Saída de áudio').selectOption(saidas[0]!);
  await j.getByLabel('Cancelamento de eco').uncheck();
  await expect(j.getByRole('region', { name: 'Conexão de voz' })).toContainText('Voz conectada');
  // Volta ao padrão e desliga a supressão (o RNNoise abafa o apito do microfone falso, e o indicador de
  // fala do LiveKit quase não acende com ele): a ana volta a ver o dono falando depois das trocas a quente.
  // O que apita é o padrão do Chromium ("default"), que na lista é a opção "Padrão do sistema".
  const voltar = entradas.includes(emUso!) ? emUso! : '';
  await j.getByLabel('Microfone', { exact: true }).selectOption(voltar);
  await expect(status).toHaveAttribute('data-dispositivo', emUso!, { timeout: 10_000 });
  await j.getByLabel('Supressão de ruído').uncheck();
  // Parar o teste devolve o microfone e o áudio da chamada.
  await j.getByRole('button', { name: 'Parar teste' }).click();
  await expect(j.getByRole('button', { name: 'Mutar microfone' })).toHaveAttribute('aria-pressed', 'false');
  await expect(j.getByRole('button', { name: 'Desligar áudio' })).toHaveAttribute('aria-pressed', 'false');
  await expect(ana.janela.getByRole('list', { name: 'Na voz em Papo' }).getByRole('listitem', { name: 'dono, falando' })).toBeVisible({ timeout: 15_000 });
  await expect(ana.janela.locator('[data-testid="audios-voz"] audio')).toHaveCount(1);
  await print(ana.janela, 'T15-ana-ouve-dono-depois-das-trocas');

  // CA-30: reabrir o app mantém as escolhas.
  await dono.app.close();
  const reaberto = await abrirApp('dono');
  await noMenu(reaberto.janela, 'Configurações');
  await expect(reaberto.janela.getByLabel('Microfone', { exact: true })).toHaveValue(voltar);
  await expect(reaberto.janela.getByLabel('Cancelamento de eco')).not.toBeChecked();
  await expect(reaberto.janela.getByLabel('Supressão de ruído')).not.toBeChecked();
  // Ligado no começo do teste: a escolha fica guardada.
  await expect(reaberto.janela.getByLabel('Controle automático de ganho')).toBeChecked();
  await print(reaberto.janela, 'T15-escolhas-guardadas-apos-reabrir');

  await reaberto.app.close();
  await ana.app.close();
});

/** Simula o que o uiohook entregaria (tecla do sistema, com a janela em segundo plano). */
const teclaGlobal = (app: ElectronApplication, tipo: 'down' | 'up', codigo: string, mods: Record<string, boolean> = {}) =>
  app.evaluate((_e, [t, c, m]) => (globalThis as unknown as { __teclaGlobal: (...a: unknown[]) => void }).__teclaGlobal(t, c, m), [tipo, codigo, mods] as const);

test('CA-21, CA-22, CA-23, CA-24: sensibilidade, push-to-talk pelo atalho global, atalho trocado e deafen', async () => {
  test.setTimeout(150_000);
  const dono = await entrar('dono', true);
  await servidor.inject({ method: 'POST', url: '/api/auth/cadastro', payload: { convite: CONVITE, usuario: 'ana', senha: 'Senha-forte-1' } });
  const ana = await entrar('ana', false);
  const j = dono.janela;
  const donoFalando = ana.janela.getByRole('list', { name: 'Na voz em Papo' }).getByRole('listitem', { name: 'dono, falando' });
  /** Fica `ms` sem ver o dono falando na janela da ana. */
  const semFalar = async (ms: number) => {
    for (let t = 0; t < ms; t += 200) {
      expect(await donoFalando.count()).toBe(0);
      await ana.janela.waitForTimeout(200);
    }
  };

  // O apito do microfone falso é abafado pelo RNNoise: desliga a supressão para medir o portão.
  await noMenu(j, 'Configurações');
  await j.getByLabel('Supressão de ruído').uncheck();
  await fecharConfig(j);
  await j.getByRole('button', { name: 'Criar canal de voz' }).click();
  await j.getByLabel('Nome do novo canal de voz').fill('Papo');
  await j.getByRole('button', { name: 'Criar', exact: true }).click();
  for (const p of [dono, ana]) {
    await p.janela.getByRole('button', { name: 'Entrar no canal de voz Papo' }).click();
    await expect(p.janela.getByRole('region', { name: 'Conexão de voz' })).toContainText('Voz conectada', { timeout: 15_000 });
  }

  // CA-21: sensibilidade no máximo (0 dB) — o apito não abre o portão; baixando, abre.
  await noMenu(j, 'Configurações');
  await j.getByLabel(/Sensibilidade da detecção de voz/).fill('0');
  await ana.janela.waitForTimeout(1500);
  await semFalar(3000);
  await j.getByLabel(/Sensibilidade da detecção de voz/).fill('-60');
  await expect(donoFalando).toBeVisible({ timeout: 15_000 });
  await expect(j.getByRole('img', { name: 'Transmitindo' })).toBeVisible();

  // CA-22: push-to-talk com a tecla ` (crase) definida pela tela; a tecla vem do sistema (janela sem foco).
  await j.getByRole('radio', { name: /Push-to-talk/ }).check();
  await secaoConfig(j, 'Atalhos');
  const linhaPtt = j.getByRole('listitem', { name: 'Push-to-talk' });
  await linhaPtt.getByRole('button', { name: /^Alterar atalho/ }).click();
  await j.keyboard.press('Backquote');
  await expect(j.getByTestId('atalho-ptt')).toHaveText('`');
  await ana.janela.waitForTimeout(1500);
  await semFalar(2000);
  await teclaGlobal(dono.app, 'down', 'Backquote');
  // O portão abre na hora (indicador local); o "falando" da ana depende da detecção do LiveKit, mais lenta sob carga.
  await expect(j.getByRole('img', { name: 'Transmitindo' })).toBeVisible({ timeout: 5_000 });
  await expect(donoFalando).toBeVisible({ timeout: 25_000 });
  await print(ana.janela, 'T16-ptt-segurado-ana-ve-dono-falando');
  await teclaGlobal(dono.app, 'up', 'Backquote');
  await expect(donoFalando).toHaveCount(0, { timeout: 10_000 });

  // CA-23: troca o atalho do mute para F8; o novo funciona, o antigo não (e continua depois de reiniciar).
  const linhaMudo = j.getByRole('listitem', { name: 'Mute (microfone)' });
  await linhaMudo.getByRole('button', { name: /^Alterar atalho/ }).click();
  await j.keyboard.press('Control+Shift+KeyD');
  await expect(j.getByRole('alert')).toContainText('já é o atalho de Deafen');
  await j.keyboard.press('F8');
  await expect(j.getByTestId('atalho-mudo')).toHaveText('F8');
  const botaoMute = j.getByRole('button', { name: 'Mutar microfone', exact: true });
  await teclaGlobal(dono.app, 'down', 'KeyM', { ctrl: true, shift: true });
  await teclaGlobal(dono.app, 'up', 'KeyM', { ctrl: true, shift: true });
  await expect(botaoMute).toHaveAttribute('aria-pressed', 'false');
  await teclaGlobal(dono.app, 'down', 'F8');
  await teclaGlobal(dono.app, 'up', 'F8');
  await expect(botaoMute).toHaveAttribute('aria-pressed', 'true');
  await expect(ana.janela.getByRole('list', { name: 'Na voz em Papo' }).getByLabel('microfone desligado')).toBeVisible();
  await teclaGlobal(dono.app, 'down', 'F8');
  await teclaGlobal(dono.app, 'up', 'F8');
  await expect(botaoMute).toHaveAttribute('aria-pressed', 'false');
  await fecharConfig(j);

  // CA-24: deafen pelo atalho (Ctrl+Shift+D): microfone também muda, e a ana vê os ícones.
  await teclaGlobal(dono.app, 'down', 'KeyD', { ctrl: true, shift: true });
  await teclaGlobal(dono.app, 'up', 'KeyD', { ctrl: true, shift: true });
  await expect(j.getByRole('button', { name: 'Desligar áudio', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(botaoMute).toHaveAttribute('aria-pressed', 'true');
  await expect(ana.janela.getByRole('list', { name: 'Na voz em Papo' }).getByLabel('sem áudio')).toBeVisible();
  // O dono não ouve ninguém: o áudio da ana fica com volume 0.
  const audiosDoDono = j.locator('[data-testid="audios-voz"] audio');
  await expect(audiosDoDono).toHaveCount(1);
  await expect(audiosDoDono).toHaveAttribute('data-volume', '0');
  // Com PTT apertado e deafen, nada sai.
  await teclaGlobal(dono.app, 'down', 'Backquote');
  await ana.janela.waitForTimeout(1500);
  await semFalar(2000);
  await teclaGlobal(dono.app, 'up', 'Backquote');
  await print(j, 'T16-painel-voz-deafen');
  await j.getByRole('button', { name: 'Desligar áudio', exact: true }).click();
  await expect(audiosDoDono).toHaveAttribute('data-volume', '1');
  await expect(j.getByRole('button', { name: 'Mutar microfone', exact: true })).toHaveAttribute('aria-pressed', 'false');

  await dono.app.close();
  const reaberto = await abrirApp('dono');
  await noMenu(reaberto.janela, 'Configurações');
  await expect(reaberto.janela.getByRole('radio', { name: /Push-to-talk/ })).toBeChecked();
  await secaoConfig(reaberto.janela, 'Atalhos');
  await expect(reaberto.janela.getByTestId('atalho-mudo')).toHaveText('F8');
  await expect(reaberto.janela.getByTestId('atalho-ptt')).toHaveText('`');
  await print(reaberto.janela, 'T16-atalhos-depois-de-reiniciar');
  await reaberto.app.close();
  await ana.app.close();
});

test('CA-27, CA-29, CA-58: volume por pessoa só para quem ajustou, sons de entrar/sair e silenciar lembrado', async () => {
  test.setTimeout(150_000);
  const dono = await entrar('dono', true);
  await servidor.inject({ method: 'POST', url: '/api/auth/cadastro', payload: { convite: CONVITE, usuario: 'ana', senha: 'Senha-forte-1' } });
  const ana = await entrar('ana', false);
  const somDa = (p: Page) => p.evaluate(() => document.documentElement.dataset.somVoz ?? '');

  await dono.janela.getByRole('button', { name: 'Criar canal de voz' }).click();
  await dono.janela.getByLabel('Nome do novo canal de voz').fill('Papo');
  await dono.janela.getByRole('button', { name: 'Criar', exact: true }).click();

  // CA-29: a ana está no canal; o dono entra e sai — ela ouve os sons.
  await ana.janela.getByRole('button', { name: 'Entrar no canal de voz Papo' }).click();
  await expect(ana.janela.getByRole('region', { name: 'Conexão de voz' })).toContainText('Voz conectada', { timeout: 15_000 });
  await expect.poll(() => somDa(ana.janela)).toMatch(/^entrar:/);
  const antes = await somDa(ana.janela);
  await dono.janela.getByRole('button', { name: 'Entrar no canal de voz Papo' }).click();
  await expect(dono.janela.getByRole('region', { name: 'Conexão de voz' })).toContainText('Voz conectada', { timeout: 15_000 });
  await expect.poll(() => somDa(ana.janela)).not.toBe(antes);
  expect(await somDa(ana.janela)).toMatch(/^entrar:/);

  // CA-27: a ana baixa o dono para 50%; só na máquina dela.
  await expect(ana.janela.locator('[data-testid="audios-voz"] audio')).toHaveCount(1, { timeout: 15_000 });
  await ana.janela.getByRole('button', { name: 'Ajustes de voz de dono' }).click();
  await ana.janela.getByLabel(/Volume de dono/).fill('150');
  await expect(ana.janela.locator('[data-testid="audios-voz"] audio')).toHaveAttribute('data-volume', '1.5');
  await ana.janela.getByLabel(/Volume de dono/).fill('50');
  await expect(ana.janela.locator('[data-testid="audios-voz"] audio')).toHaveAttribute('data-volume', '0.5');
  await expect(dono.janela.locator('[data-testid="audios-voz"] audio')).toHaveAttribute('data-volume', '1');
  await print(ana.janela, 'T17-volume-por-pessoa');

  // CA-58: a ana silencia o dono; ele não fica sabendo.
  await ana.janela.getByRole('button', { name: 'Silenciar dono' }).click();
  await expect(ana.janela.locator('[data-testid="audios-voz"] audio')).toHaveAttribute('data-volume', '0');
  await expect(ana.janela.getByLabel('silenciado por você')).toBeVisible();
  await expect(dono.janela.getByLabel('silenciado por você')).toHaveCount(0);
  await expect(dono.janela.locator('[data-testid="audios-voz"] audio')).toHaveAttribute('data-volume', '1');

  // CA-29: o dono sai — a ana ouve o som de saída.
  const antesSaida = await somDa(ana.janela);
  await dono.janela.getByRole('button', { name: 'Sair da voz' }).click();
  await expect.poll(() => somDa(ana.janela)).not.toBe(antesSaida);
  expect(await somDa(ana.janela)).toMatch(/^sair:/);

  // Reabrir a ana: o dono continua silenciado e com o volume guardado.
  await ana.app.close();
  const ana2 = await abrirApp('ana');
  await ana2.janela.getByRole('button', { name: 'Entrar no canal de voz Papo' }).click();
  await dono.janela.getByRole('button', { name: 'Entrar no canal de voz Papo' }).click();
  await expect(ana2.janela.locator('[data-testid="audios-voz"] audio')).toHaveAttribute('data-volume', '0', { timeout: 15_000 });
  await ana2.janela.getByRole('button', { name: 'Ajustes de voz de dono' }).click();
  await expect(ana2.janela.getByLabel(/Volume de dono/)).toHaveValue('50');
  await expect(ana2.janela.getByRole('button', { name: 'Silenciar dono' })).toHaveAttribute('aria-pressed', 'true');
  await ana2.janela.getByRole('button', { name: 'Silenciar dono' }).click();
  await expect(ana2.janela.locator('[data-testid="audios-voz"] audio')).toHaveAttribute('data-volume', '0.5');
  await print(ana2.janela, 'T17-silenciar-lembrado-apos-reabrir');

  // Sons desligados nas Configurações: o dono sai e a ana não ouve nada.
  await noMenu(ana2.janela, 'Configurações');
  await ana2.janela.getByLabel('Sons de entrar e sair da voz e de mute').uncheck();
  await fecharConfig(ana2.janela);
  const semSom = await somDa(ana2.janela);
  await dono.janela.getByRole('button', { name: 'Sair da voz' }).click();
  await expect(ana2.janela.getByRole('list', { name: 'Na voz em Papo' }).getByRole('listitem')).toHaveCount(1);
  await ana2.janela.waitForTimeout(500);
  expect(await somDa(ana2.janela)).toBe(semSom);

  await dono.app.close();
  await ana2.app.close();
});

/** WAV PCM 8 kHz mono com um tom de 440 Hz. */
function wavTom(segundos: number): Buffer {
  const amostras = 8000 * segundos;
  const b = Buffer.alloc(44 + amostras * 2);
  b.write('RIFF', 0, 'latin1');
  b.writeUInt32LE(36 + amostras * 2, 4);
  b.write('WAVEfmt ', 8, 'latin1');
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(8000, 24);
  b.writeUInt32LE(16000, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36, 'latin1');
  b.writeUInt32LE(amostras * 2, 40);
  for (let i = 0; i < amostras; i++) b.writeInt16LE(Math.round(8000 * Math.sin((2 * Math.PI * 440 * i) / 8000)), 44 + i * 2);
  return b;
}

test('CA-32, CA-33, CA-34, CA-35: soundboard no canal de voz', async () => {
  test.setTimeout(120_000);
  const dono = await entrar('dono', true);
  await servidor.inject({ method: 'POST', url: '/api/auth/cadastro', payload: { convite: CONVITE, usuario: 'ana', senha: 'Senha-forte-1' } });
  const ana = await entrar('ana', false);
  const j = dono.janela;
  const tocouNa = (p: Page) => p.evaluate(() => document.documentElement.dataset.somSoundboard ?? '');

  // O dono (admin) cadastra um som pela tela.
  await noMenu(j, 'Soundboard');
  await j.getByLabel('Nome do som').fill('Grilo');
  await j.getByLabel('Arquivo de áudio').setInputFiles({ name: 'grilo.wav', mimeType: 'audio/wav', buffer: wavTom(1) });
  await j.getByRole('button', { name: 'Cadastrar som' }).click();
  await expect(j.getByRole('status')).toContainText('cadastrado');
  await j.getByRole('button', { name: 'Voltar' }).click();

  // CA-33: fora da voz não dá para tocar (desde o painel compacto, o botão do soundboard fica na barra da voz).
  await expect(j.getByRole('button', { name: 'Tocar sons' })).toHaveCount(0);
  const painel = j.getByRole('region', { name: 'Soundboard' });

  await j.getByRole('button', { name: 'Criar canal de voz' }).click();
  await j.getByLabel('Nome do novo canal de voz').fill('Papo');
  await j.getByRole('button', { name: 'Criar', exact: true }).click();
  for (const p of [dono, ana]) {
    await p.janela.getByRole('button', { name: 'Entrar no canal de voz Papo' }).click();
    await expect(p.janela.getByRole('region', { name: 'Conexão de voz' })).toContainText('Voz conectada', { timeout: 15_000 });
  }

  // CA-32: o dono toca; a ana ouve e vê quem tocou.
  await j.getByRole('button', { name: 'Tocar sons' }).click();
  await painel.getByRole('button', { name: 'Grilo' }).click();
  await expect(ana.janela.locator('.aviso-som')).toHaveText('🔊 dono tocou Grilo');
  await expect.poll(() => tocouNa(ana.janela)).toMatch(/^\d+:/);
  await print(ana.janela, 'T19-ana-ve-quem-tocou');
  // CA-34: logo depois, o botão descansa.
  await expect(painel.getByRole('button', { name: 'Grilo' })).toBeDisabled();
  await print(j, 'T19-painel-soundboard');

  // CA-35: a ana zera o volume do soundboard — vê o aviso, mas não toca.
  await ana.janela.getByRole('button', { name: 'Tocar sons' }).click();
  await ana.janela.getByLabel(/Volume do soundboard/).fill('0');
  const ultimo = await tocouNa(ana.janela);
  await expect(painel.getByRole('button', { name: 'Grilo' })).toBeEnabled({ timeout: 5_000 });
  await painel.getByRole('button', { name: 'Grilo' }).click();
  await expect(ana.janela.locator('.aviso-som')).toBeVisible();
  await ana.janela.waitForTimeout(800);
  expect(await tocouNa(ana.janela)).toBe(ultimo);
  // As vozes continuam: o áudio do dono segue chegando na ana.
  await expect(ana.janela.locator('[data-testid="audios-voz"] audio')).toHaveCount(1);

  // RN-12: com deafen, o som também não toca (volume de volta a 80%).
  await ana.janela.getByLabel(/Volume do soundboard/).fill('80');
  await ana.janela.getByRole('button', { name: 'Desligar áudio', exact: true }).click();
  const antesDeafen = await tocouNa(ana.janela);
  await expect(painel.getByRole('button', { name: 'Grilo' })).toBeEnabled({ timeout: 5_000 });
  await painel.getByRole('button', { name: 'Grilo' }).click();
  await ana.janela.waitForTimeout(800);
  expect(await tocouNa(ana.janela)).toBe(antesDeafen);

  // atalhos-de-sons (CA-2, CA-6): o dono põe F1 no Grilo; o atalho global (app em segundo plano) toca para a sala.
  await ana.janela.getByRole('button', { name: 'Desligar áudio', exact: true }).click();
  await j.getByRole('button', { name: 'Fechar soundboard' }).click();
  await noMenu(j, 'Configurações');
  await secaoConfig(j, 'Atalhos');
  await j.getByRole('button', { name: 'Usar F1 para Grilo' }).click();
  await expect(j.getByRole('listitem', { name: 'Grilo' }).locator('kbd')).toHaveText('F1');
  await fecharConfig(j);
  const antesAtalho = await tocouNa(ana.janela);
  await expect.poll(async () => {
    await teclaGlobal(dono.app, 'down', 'F1');
    await teclaGlobal(dono.app, 'up', 'F1');
    return tocouNa(ana.janela);
  }, { timeout: 10_000, intervals: [1000] }).not.toBe(antesAtalho);
  await j.getByRole('button', { name: 'Tocar sons' }).click();
  await expect(painel.getByRole('button', { name: /^Grilo/ }).locator('kbd')).toHaveText('F1');

  await dono.app.close();
  await ana.app.close();
});


test('CA-56, CA-57: status online, ausente e offline na lista de membros', async () => {
  test.setTimeout(90_000);
  const dono = await entrar('dono', true);
  await servidor.inject({ method: 'POST', url: '/api/auth/cadastro', payload: { convite: CONVITE, usuario: 'ana', senha: 'Senha-forte-1' } });
  const ana = await entrar('ana', false);
  const membros = dono.janela.getByRole('list', { name: 'Membros' });

  await expect(membros.getByRole('listitem', { name: 'ana, online' })).toBeVisible();
  // Conectados agrupados por cargo: o dono (administrador) e a ana (membro).
  await expect(membros).toContainText('Administradores — 1');
  await expect(membros).toContainText('Membros — 1');

  // CA-57: 10 min sem mexer (simulado) → ausente; mexeu → online.
  await ocioso(ana.app, 700);
  await expect(membros.getByRole('listitem', { name: 'ana, ausente' })).toBeVisible();
  await print(dono.janela, 'T28-ana-ausente');
  await ocioso(ana.app, 3);
  await expect(membros.getByRole('listitem', { name: 'ana, online' })).toBeVisible();

  // CA-56: fechou o app → offline depois da carência; abriu de novo → online.
  await ana.app.close();
  await expect(membros.getByRole('listitem', { name: 'ana, offline' })).toBeVisible({ timeout: 10_000 });
  await expect(membros).toContainText('Offline — 1');
  await print(dono.janela, 'T28-ana-offline');
  const ana2 = await abrirApp('ana');
  await expect(membros.getByRole('listitem', { name: 'ana, online' })).toBeVisible({ timeout: 15_000 });

  // Backlog v2, item 2: status escolhido pela ana, visto pelo dono; o invisível fica guardado ao reabrir.
  // O menu do status (botão com a bolinha e a lista de opções).
  const escolherStatus = async (j: Page, opcao: string) => {
    await j.getByRole('button', { name: /^Meu status:/ }).click();
    await j.getByRole('option', { name: new RegExp(`^${opcao}`) }).click();
  };
  await escolherStatus(ana2.janela, 'Não incomodar');
  await expect(membros.getByRole('listitem', { name: 'ana, não incomodar' })).toBeVisible();
  await escolherStatus(ana2.janela, 'Invisível');
  await expect(membros.getByRole('listitem', { name: 'ana, offline' })).toBeVisible();
  await ana2.app.close();
  const ana3 = await abrirApp('ana');
  await expect(ana3.janela.getByRole('button', { name: 'Meu status: Invisível' })).toBeVisible();
  // Reabriu invisível: segue offline para o dono (depois de a carência passar sem ela voltar).
  await ana3.janela.waitForTimeout(2500);
  await expect(membros.getByRole('listitem', { name: 'ana, offline' })).toBeVisible();
  await escolherStatus(ana3.janela, 'Online');
  await expect(membros.getByRole('listitem', { name: 'ana, online' })).toBeVisible();

  await dono.app.close();
  await ana3.app.close();
});

test('backlog v2, item 14: /tocar no chat põe o bot no canal de voz; todos ouvem e veem; pular e parar', async () => {
  test.setTimeout(90_000);
  const dono = await entrar('dono', true);
  await servidor.inject({ method: 'POST', url: '/api/auth/cadastro', payload: { convite: CONVITE, usuario: 'ana', senha: 'Senha-forte-1' } });
  const ana = await entrar('ana', false);
  const chat = dono.janela.getByLabel('Mensagem para #geral');

  // Fora da voz: o bot recusa.
  await chat.fill('/tocar tom de teste');
  await chat.press('Enter');
  await expect(dono.janela.getByRole('alert').filter({ hasText: 'Entre num canal de voz para usar o bot de música.' })).toBeVisible();

  for (const p of [dono, ana]) {
    await p.janela.getByRole('button', { name: 'Entrar no canal de voz Sala 1' }).click();
    await expect(p.janela.getByRole('region', { name: 'Conexão de voz' })).toContainText('Voz conectada', { timeout: 15_000 });
  }
  // "/" abre a lista de comandos do ToOuvini; escolher /play deixa o campo pronto para o link ou nome.
  await chat.fill('/');
  const paleta = dono.janela.getByRole('listbox', { name: 'Comandos' });
  await expect(paleta.getByRole('option')).toHaveCount(7);
  await chat.fill('/pl');
  await expect(paleta.getByRole('option')).toHaveCount(1);
  await chat.press('Enter');
  await expect(chat).toHaveValue('/play ');
  await chat.pressSequentially('tom de teste');
  await chat.press('Enter');
  const painelAna = ana.janela.getByRole('region', { name: 'Música no canal' });
  await expect(painelAna).toContainText('Tom de teste (ytsearch1:tom de teste)', { timeout: 15_000 });
  await dono.janela.waitForTimeout(1100);
  await chat.fill('/p segunda');
  await chat.press('Enter');
  // O comando não vira mensagem no chat.
  await expect(ana.janela.getByText('/tocar tom de teste')).toHaveCount(0);

  await expect(painelAna).toContainText('pedido por dono');
  await expect(painelAna).toContainText('Depois: Tom de teste (ytsearch1:segunda)');
  // A ana ouve o bot: o áudio dele chega pelo LiveKit e tem som (não é silêncio).
  const audioBot = ana.janela.locator('[data-testid="audios-voz"] audio[data-participante="bot-musica"]');
  await expect(audioBot).toHaveCount(1, { timeout: 15_000 });
  await expect
    .poll(
      () =>
        audioBot.evaluate(async (el: HTMLAudioElement) => {
          const faixa = (el.srcObject as MediaStream | null)?.getAudioTracks()[0];
          if (!faixa) return 0;
          const ctx = new AudioContext();
          const analisador = ctx.createAnalyser();
          ctx.createMediaStreamSource(new MediaStream([faixa])).connect(analisador);
          await new Promise((r) => setTimeout(r, 300));
          const dados = new Float32Array(analisador.fftSize);
          analisador.getFloatTimeDomainData(dados);
          void ctx.close();
          return Math.max(...dados.map(Math.abs));
        }),
      { timeout: 15_000 },
    )
    .toBeGreaterThan(0.01);
  await ana.janela.screenshot({ path: join(__dirname, '../../docs/demandas/to-falando-v2/prints/bot-musica.png') });

  // Volume do ToOuvini só para a ana: começa em 50% e a barra muda o volume do áudio dele.
  const volume = painelAna.getByLabel('Volume do ToOuvini');
  await expect(volume).toHaveValue('50');
  await volume.fill('20');
  await expect.poll(() => audioBot.getAttribute('data-volume')).toBe('0.2');
  // Pausar e continuar; pular vai para a segunda.
  await painelAna.getByRole('button', { name: 'Pausar' }).click();
  await expect(painelAna).toContainText('pausado');
  await chat.fill('/resume');
  await chat.press('Enter');
  await expect(painelAna).toContainText('tocando');
  await painelAna.getByRole('button', { name: 'Pular' }).click();
  await expect(painelAna).toContainText('Tom de teste (ytsearch1:segunda)', { timeout: 15_000 });
  await expect(painelAna).not.toContainText('Depois:');
  // Parar: limpa e o ToOuvini espera na sala; /kick tira ele de lá.
  await dono.janela.getByRole('region', { name: 'Música no canal' }).getByRole('button', { name: 'Parar' }).click();
  await expect(painelAna).toContainText('na sala, sem música', { timeout: 15_000 });
  await chat.fill('/kick');
  await chat.press('Enter');
  await expect(painelAna).toHaveCount(0, { timeout: 15_000 });
  await expect(audioBot).toHaveCount(0, { timeout: 15_000 });

  await dono.app.close();
  await ana.app.close();
});

test('CA-36: câmera ligada aparece para o outro e some ao desligar', async () => {
  test.setTimeout(90_000);
  const dono = await entrar('dono', true);
  await servidor.inject({ method: 'POST', url: '/api/auth/cadastro', payload: { convite: CONVITE, usuario: 'ana', senha: 'Senha-forte-1' } });
  const ana = await entrar('ana', false);
  await dono.janela.getByRole('button', { name: 'Criar canal de voz' }).click();
  await dono.janela.getByLabel('Nome do novo canal de voz').fill('Papo');
  await dono.janela.getByRole('button', { name: 'Criar', exact: true }).click();
  for (const p of [dono, ana]) {
    await p.janela.getByRole('button', { name: 'Entrar no canal de voz Papo' }).click();
    await expect(p.janela.getByRole('region', { name: 'Conexão de voz' })).toContainText('Voz conectada', { timeout: 15_000 });
  }

  await dono.janela.getByRole('button', { name: 'Câmera', exact: true }).click();
  await expect(dono.janela.getByRole('button', { name: 'Câmera', exact: true })).toHaveAttribute('aria-pressed', 'true');
  // A prévia do dono e o vídeo dele na ana, com imagem de verdade (câmera falsa do Chromium).
  await expect(dono.janela.getByLabel('Vídeo de dono')).toBeVisible();
  const videoNaAna = ana.janela.getByLabel('Vídeo de dono');
  await expect(videoNaAna).toBeVisible({ timeout: 15_000 });
  await expect.poll(() => videoNaAna.evaluate((v: HTMLVideoElement) => v.videoWidth), { timeout: 15_000 }).toBeGreaterThan(0);
  await expect(ana.janela.getByRole('list', { name: 'Na voz em Papo' }).getByLabel('câmera ligada')).toBeVisible();
  await print(ana.janela, 'T20-ana-ve-camera-do-dono');

  // Backlog v2, itens 11 e 11b: botão de tela cheia em cada câmera; a grade vira janelinha flutuante e arrastável.
  const cameras = ana.janela.getByRole('region', { name: 'Câmeras' });
  await expect(cameras.getByRole('button', { name: 'Tela cheia: dono' })).toBeAttached();
  await cameras.getByRole('button', { name: 'Câmeras flutuantes' }).click();
  await expect(cameras).toHaveClass(/flutuante/);
  const antes = (await cameras.boundingBox())!;
  await ana.janela.mouse.move(antes.x + 20, antes.y + 10);
  await ana.janela.mouse.down();
  await ana.janela.mouse.move(antes.x + 220, antes.y + 160, { steps: 8 });
  await ana.janela.mouse.up();
  const depois = (await cameras.boundingBox())!;
  expect(depois.x - antes.x).toBeGreaterThan(150);
  expect(depois.y - antes.y).toBeGreaterThan(100);
  await ana.janela.screenshot({ path: join(__dirname, '../../docs/demandas/to-falando-v2/prints/cameras-flutuantes.png') });
  await cameras.getByRole('button', { name: 'Prender as câmeras no topo' }).click();
  await expect(cameras).not.toHaveClass(/flutuante/);

  // Ocultar e mostrar as câmeras: o vídeo volta e continua tocando (não fica parado nem preto).
  await ana.janela.getByRole('button', { name: 'Mostrar câmeras' }).click();
  await expect(cameras).toHaveCount(0);
  await ana.janela.waitForTimeout(1500);
  await ana.janela.getByRole('button', { name: 'Mostrar câmeras' }).click();
  await expect(videoNaAna).toBeVisible();
  const tempo = () => videoNaAna.evaluate((v: HTMLVideoElement) => ({ largura: v.videoWidth, tempo: v.currentTime, pausado: v.paused }));
  await expect.poll(async () => (await tempo()).largura, { timeout: 15_000 }).toBeGreaterThan(0);
  const t0 = (await tempo()).tempo;
  await expect.poll(async () => (await tempo()).tempo, { timeout: 10_000 }).toBeGreaterThan(t0 + 0.5);
  // video-teatro-cameras-e-sons, CA-1: arrastada para cima da lista de membros (e além da borda), a janelinha fica
  // inteira na janela e por cima da lista (antes ela ficava presa ao painel do meio e sumia).
  await cameras.getByRole('button', { name: 'Câmeras flutuantes' }).click();
  const tamanho = await ana.janela.evaluate(() => ({ l: window.innerWidth, a: window.innerHeight }));
  const inicio = (await cameras.boundingBox())!;
  await ana.janela.mouse.move(inicio.x + 20, inicio.y + 10);
  await ana.janela.mouse.down();
  await ana.janela.mouse.move(tamanho.l + 300, inicio.y + 60, { steps: 10 });
  await ana.janela.mouse.up();
  const caixa = (await cameras.boundingBox())!;
  expect(caixa.x + caixa.width).toBeLessThanOrEqual(tamanho.l);
  expect(caixa.y + caixa.height).toBeLessThanOrEqual(tamanho.a);
  const centro = { x: caixa.x + caixa.width / 2, y: caixa.y + caixa.height / 2 };
  expect(await ana.janela.evaluate(({ x, y }) => !!document.elementFromPoint(x, y)?.closest('[aria-label="Câmeras"]'), centro)).toBe(true);
  await ana.janela.screenshot({ path: join(__dirname, '../../docs/demandas/video-teatro-cameras-e-sons/prints/cameras-sobre-membros.png') });
  // CA-2: "Voltar as câmeras ao lugar" (no painel de voz) leva ao canto padrão.
  await ana.janela.getByRole('button', { name: 'Voltar as câmeras ao lugar' }).click();
  await expect.poll(async () => Math.round((await cameras.boundingBox())!.x)).toBe(24);
  // CA-3: em janela própria a câmera do dono toca lá (mesma faixa) e sai do app; fechar a janela traz de volta.
  const janelaPropria = ana.app.waitForEvent('window');
  await cameras.getByRole('button', { name: 'Abrir as câmeras em janela própria' }).click();
  const filha = await janelaPropria;
  await expect.poll(() => filha.evaluate(() => (document.querySelector('video[aria-label="Vídeo de dono"]') as HTMLVideoElement | null)?.videoWidth ?? 0), { timeout: 15_000 }).toBeGreaterThan(0);
  await expect(ana.janela.getByText('As câmeras estão numa janela própria.')).toBeVisible();
  await filha.screenshot({ path: join(__dirname, '../../docs/demandas/video-teatro-cameras-e-sons/prints/cameras-janela-propria.png') });
  await filha.close();
  await expect(videoNaAna).toBeVisible();
  await cameras.getByRole('button', { name: 'Prender as câmeras no topo' }).click();
  const quantasDaAna = () => ana.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length);

  // A minha própria câmera também volta (prévia local).
  const minha = dono.janela.getByLabel('Vídeo de dono');
  await dono.janela.getByRole('button', { name: 'Mostrar câmeras' }).click();
  await expect(minha).toHaveCount(0);
  await dono.janela.waitForTimeout(1500);
  await dono.janela.getByRole('button', { name: 'Mostrar câmeras' }).click();
  await expect(minha).toBeVisible();
  const tempoMinha = () => minha.evaluate((v: HTMLVideoElement) => ({ largura: v.videoWidth, tempo: v.currentTime }));
  await expect.poll(async () => (await tempoMinha()).largura, { timeout: 15_000 }).toBeGreaterThan(0);
  const m0 = (await tempoMinha()).tempo;
  await expect.poll(async () => (await tempoMinha()).tempo, { timeout: 10_000 }).toBeGreaterThan(m0 + 0.5);

  // A6: com as câmeras numa janela própria, o vídeo acabar (a câmera desligou ou saí da voz) fecha a janela.
  await cameras.getByRole('button', { name: 'Abrir as câmeras em janela própria' }).click();
  await expect.poll(quantasDaAna).toBe(2);
  await dono.janela.getByRole('button', { name: 'Câmera', exact: true }).click();
  await expect.poll(quantasDaAna, { timeout: 15_000 }).toBe(1);
  await expect(videoNaAna).toHaveCount(0, { timeout: 15_000 });
  await expect(ana.janela.getByRole('list', { name: 'Na voz em Papo' }).getByLabel('câmera ligada')).toHaveCount(0);

  await dono.app.close();
  await ana.app.close();
});

/**
 * som-sistema-windows CA-6: pelo grafo do PipeWire, as ligações que saem de um nó do próprio app (binário "electron" nos
 * testes, "tofalany" empacotado) e entram em algum nó da venmic. Deve ficar vazio.
 */
function ligacoesDoAppNoMicrofoneVirtual(): string[] {
  type Objeto = { id: number; type: string; info?: { props?: Record<string, unknown>; 'output-node-id'?: number; 'input-node-id'?: number } };
  const grafo = JSON.parse(execFileSync('pw-dump').toString()) as Objeto[];
  const nos = new Map(grafo.filter((o) => o.type === 'PipeWire:Interface:Node').map((o) => [o.id, o.info?.props ?? {}]));
  const doApp = (id?: number) => ['electron', 'tofalany'].includes(String(nos.get(id ?? -1)?.['application.process.binary'] ?? ''));
  const daVenmic = (id?: number) => /venmic|vencord/i.test(String(nos.get(id ?? -1)?.['node.name'] ?? ''));
  return grafo
    .filter((o) => o.type === 'PipeWire:Interface:Link' && doApp(o.info?.['output-node-id']) && daVenmic(o.info?.['input-node-id']))
    .map((o) => `${o.info?.['output-node-id']} → ${o.info?.['input-node-id']}`);
}

test('CA-37, CA-38, CA-41, CA-49: transmissão de tela com seletor, várias no canal, quem assiste e visualização grande', async () => {
  test.skip(!!globalThis.process['env'].TOFALANDO_E2E_ISOLADO, 'captura de tela: rode com npm run test:e2e:desktop');
  test.setTimeout(120_000);
  const dono = await entrar('dono', true);
  await servidor.inject({ method: 'POST', url: '/api/auth/cadastro', payload: { convite: CONVITE, usuario: 'ana', senha: 'Senha-forte-1' } });
  const ana = await entrar('ana', false);
  const d = dono.janela;
  const a = ana.janela;
  await d.getByRole('button', { name: 'Criar canal de voz' }).click();
  await d.getByLabel('Nome do novo canal de voz').fill('Papo');
  await d.getByRole('button', { name: 'Criar', exact: true }).click();
  for (const p of [dono, ana]) {
    await p.janela.getByRole('button', { name: 'Entrar no canal de voz Papo' }).click();
    await expect(p.janela.getByRole('region', { name: 'Conexão de voz' })).toContainText('Voz conectada', { timeout: 15_000 });
  }

  // CA-37: seletor próprio com miniaturas; escolher a primeira tela.
  await d.getByRole('button', { name: 'Transmitir tela', exact: true }).click();
  const seletor = d.getByRole('dialog', { name: 'Transmitir tela' });
  await expect(seletor.getByRole('region', { name: 'Telas' }).getByRole('button').first()).toBeVisible({ timeout: 15_000 });
  // Backlog v2, item 13: no Linux com PipeWire, o som do computador pode ir junto (microfone virtual sem o app).
  const fontesDeSom = () => execFileSync('pactl', ['list', 'short', 'sources']).toString();
  const temPipeWire = process.platform === 'linux' && /PipeWire/.test(execFileSync('pactl', ['info']).toString());
  const audioSistema = seletor.getByLabel('Incluir o áudio do sistema');
  if (temPipeWire) {
    await expect(audioSistema).toBeEnabled();
    await audioSistema.check();
  } else if (process.platform !== 'win32') await expect(audioSistema).toBeDisabled();
  await print(d, 'T21-seletor-de-tela');
  await seletor.getByRole('region', { name: 'Telas' }).getByRole('button').first().click();
  await expect(d.getByRole('region', { name: 'Sua transmissão' })).toBeVisible({ timeout: 15_000 });
  // Backlog v2, item 12: quem transmite vê a prévia da própria tela (a faixa local).
  // Com um monitor só, a tela transmitida é a do app: a prévia vira um aviso (sem espelho). Com mais, mostra a imagem.
  const avisoEspelho = d.getByRole('note').filter({ hasText: 'para não virar espelho' });
  if (!(await avisoEspelho.isVisible().catch(() => false))) {
    await expect.poll(() => d.getByLabel('Prévia da sua transmissão').evaluate((v: HTMLVideoElement) => v.videoWidth), { timeout: 15_000 }).toBeGreaterThan(0);
  }
  if (temPipeWire) {
    // O microfone virtual existe enquanto a tela vai. (Com a mídia falsa dos testes a janela não o enxerga e avisa
    // "sem o som do computador"; a captura com os dispositivos reais foi conferida à parte em 07/11.)
    expect(fontesDeSom()).toContain('vencord-screen-share');
    // som-sistema-windows CA-6: nenhum som do próprio app (vozes, sons) chega ao microfone virtual — sem eco no Linux.
    expect(ligacoesDoAppNoMicrofoneVirtual()).toEqual([]);
  }

  // CA-41: a ana vê o aviso, assiste grande, com imagem de verdade.
  const aviso = a.getByRole('region', { name: 'Transmissão de dono' });
  await expect(aviso.getByRole('button', { name: 'Assistir' })).toBeEnabled({ timeout: 15_000 });
  await aviso.getByRole('button', { name: 'Assistir' }).click();
  const tela = a.getByLabel('Tela de dono');
  await expect.poll(() => tela.evaluate((v: HTMLVideoElement) => v.videoWidth), { timeout: 15_000 }).toBeGreaterThan(0);
  await expect(a.getByRole('button', { name: 'Tela cheia' })).toBeVisible();
  // Item 0b do backlog v2: o painel não pode ser espremido pelo chat (cortava o vídeo e escondia a barra).
  const caixa = await a.getByRole('region', { name: 'Transmissão de dono' }).boundingBox();
  const video = await tela.boundingBox();
  const barra = await a.getByRole('button', { name: 'Tela cheia' }).boundingBox();
  expect(caixa!.height).toBeGreaterThanOrEqual(video!.height + barra!.height);
  await expect(a.getByRole('list', { name: 'Na voz em Papo' }).getByLabel('transmitindo a tela')).toBeVisible();
  await print(a, 'T21-ana-assiste-tela-do-dono');
  // bug-tela-cheia-transmissao: tela cheia direto do painel (sem passar pelo modo teatro) ocupa a tela inteira;
  // antes, a regra que guarda espaço para o chat limitava o vídeo a ~60% da altura.
  await a.getByRole('button', { name: 'Tela cheia' }).click();
  await expect.poll(() => a.evaluate(() => !!document.fullscreenElement)).toBe(true);
  await expect.poll(async () => {
    const alturaTela = await a.evaluate(() => window.innerHeight);
    return (await tela.boundingBox())!.height / alturaTela;
  }).toBeGreaterThan(0.95);
  await a.getByRole('button', { name: 'Sair da tela cheia' }).click({ force: true });
  await expect.poll(() => a.evaluate(() => !!document.fullscreenElement)).toBe(false);

  // teste-de-microfone (item 58, CA-7): sem contador flutuante; o olho fica no painel. Modo teatro inteiro na janela
  // (video-teatro, CA-6); a barra cabe numa janela de 900 px (CA-7).
  for (const p of [d, a]) await expect(p.locator('.contador-espectadores')).toHaveCount(0);
  await expect(a.locator('.transmissao-grande .espectadores-botao').first()).toBeVisible({ timeout: 10_000 });
  await a.getByRole('button', { name: 'Modo teatro' }).click();
  const teatro = (await a.locator('.transmissao-grande.teatro').boundingBox())!;
  const vista = await a.evaluate(() => ({ l: window.innerWidth, a: window.innerHeight }));
  expect(teatro.x).toBeGreaterThanOrEqual(0);
  expect(teatro.x + teatro.width).toBeLessThanOrEqual(vista.l);
  expect(teatro.y + teatro.height).toBeLessThanOrEqual(vista.a);
  await a.mouse.move(vista.l / 2, vista.a / 2);
  await a.screenshot({ path: join(__dirname, '../../docs/demandas/video-teatro-cameras-e-sons/prints/teatro.png') });
  await a.keyboard.press('Escape');
  await expect(a.locator('.teatro-fundo')).toHaveCount(0);
  await ana.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setSize(900, 700));
  await expect.poll(async () => {
    const largura = await a.evaluate(() => window.innerWidth);
    const botoes = await a.getByRole('region', { name: 'Transmissão de dono' }).locator('.transmissao-acoes button').evaluateAll((bs) => bs.map((b) => b.getBoundingClientRect().right));
    return botoes.every((r) => r <= largura);
  }).toBe(true);
  // A barra da prévia ampliada de quem transmite também cabe em 900 px (CA-7), quando a prévia aparece.
  await dono.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setSize(900, 700));
  if (await d.getByRole('button', { name: 'Ampliar prévia' }).isVisible().catch(() => false)) {
    await d.getByRole('button', { name: 'Ampliar prévia' }).click();
    const larguraD = await d.evaluate(() => window.innerWidth);
    const direitas = await d.getByRole('dialog', { name: 'Prévia ampliada' }).locator('button').evaluateAll((bs) => bs.map((b) => b.getBoundingClientRect().right));
    expect(direitas.every((r) => r <= larguraD)).toBe(true);
    await d.keyboard.press('Escape');
  }
  for (const p of [dono, ana]) await p.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setSize(1200, 760));
  await a.screenshot({ path: join(__dirname, '../../docs/demandas/video-teatro-cameras-e-sons/prints/barra-900px.png') });

  // O dono vê que a ana está assistindo (olho com o número).
  await expect(d.getByRole('region', { name: 'Sua transmissão' }).getByRole('button', { name: '1 pessoa assistindo' })).toBeVisible({ timeout: 10_000 });

  // CA-38 (v0.14): várias transmissões no mesmo canal — a ana transmite junto com o dono.
  await a.getByRole('button', { name: 'Transmitir tela', exact: true }).click();
  await a.getByRole('dialog', { name: 'Transmitir tela' }).getByRole('region', { name: 'Telas' }).getByRole('button').first().click();
  await expect(a.getByRole('region', { name: 'Sua transmissão' })).toBeVisible({ timeout: 15_000 });
  await expect(d.getByRole('region', { name: 'Transmissão de ana' })).toBeVisible({ timeout: 15_000 });
  await expect(a.getByRole('region', { name: 'Transmissão de dono' })).toBeVisible();
  // RN-17: a transmissão da ana (membro, 720p30) chega dentro do teto.
  await d.getByRole('region', { name: 'Transmissão de ana' }).getByRole('button', { name: 'Assistir' }).click({ timeout: 15_000 });
  const telaAna = d.getByLabel('Tela de ana');
  await expect.poll(() => telaAna.evaluate((v: HTMLVideoElement) => v.videoWidth), { timeout: 15_000 }).toBeGreaterThan(0);
  const [w, h] = await telaAna.evaluate((v: HTMLVideoElement) => [v.videoWidth, v.videoHeight]);
  expect(Math.max(w!, h!)).toBeLessThanOrEqual(1280);
  expect(Math.min(w!, h!)).toBeLessThanOrEqual(720);
  await print(d, 'v014-duas-transmissoes-no-canal');

  // O dono para; a da ana continua.
  await d.getByRole('button', { name: 'Parar transmissão' }).click();
  await expect(aviso).toHaveCount(0, { timeout: 15_000 });
  await expect(d.getByRole('region', { name: 'Transmissão de ana' })).toBeVisible();
  // O microfone virtual some com o fim da transmissão do dono.
  if (temPipeWire) await expect.poll(fontesDeSom, { timeout: 5_000 }).not.toContain('vencord-screen-share');

  // CA-49: auditoria com quem e o canal.
  const tipos = (servidor.banco.prepare("SELECT tipo, detalhes FROM auditoria WHERE tipo LIKE 'tela_%' ORDER BY id").all() as { tipo: string; detalhes: string }[]).map((r) => [r.tipo, JSON.parse(r.detalhes).atorNome, JSON.parse(r.detalhes).canalNome]);
  expect(tipos).toEqual([
    ['tela_iniciou', 'dono', 'Papo'],
    ['tela_iniciou', 'ana', 'Papo'],
    ['tela_parou', 'dono', 'Papo'],
  ]);

  await dono.app.close();
  await ana.app.close();
});

test('CA-39a, RF-28: membro só 720p30; administrador escolhe 1080p60 (e VP9) e transmite', async () => {
  test.skip(!!globalThis.process['env'].TOFALANDO_E2E_ISOLADO, 'captura de tela: rode com npm run test:e2e:desktop');
  test.setTimeout(120_000);
  const dono = await entrar('dono', true);
  await servidor.inject({ method: 'POST', url: '/api/auth/cadastro', payload: { convite: CONVITE, usuario: 'ana', senha: 'Senha-forte-1' } });
  const ana = await entrar('ana', false);
  const d = dono.janela;
  const a = ana.janela;
  await noMenu(d, 'Configurações');
  await secaoConfig(d, 'Transmissão');
  await d.getByLabel('Codec').selectOption('vp9');
  await d.getByLabel('Qualidade padrão').selectOption('1080p60');
  await fecharConfig(d);
  await d.getByRole('button', { name: 'Criar canal de voz' }).click();
  await d.getByLabel('Nome do novo canal de voz').fill('Papo');
  await d.getByRole('button', { name: 'Criar', exact: true }).click();
  for (const p of [dono, ana]) {
    await p.janela.getByRole('button', { name: 'Entrar no canal de voz Papo' }).click();
    await expect(p.janela.getByRole('region', { name: 'Conexão de voz' })).toContainText('Voz conectada', { timeout: 15_000 });
  }

  // CA-39a: a ana (membro) só tem 720p30, já selecionado.
  await a.getByRole('button', { name: 'Transmitir tela', exact: true }).click();
  const seletorAna = a.getByRole('dialog', { name: 'Transmitir tela' });
  await expect(seletorAna.getByLabel('720p30')).toBeChecked();
  await expect(seletorAna.getByLabel('1080p60')).toBeDisabled();
  await expect(seletorAna.getByLabel('1440p60')).toBeDisabled();
  await print(a, 'T22-membro-so-720p30');
  await seletorAna.getByRole('button', { name: 'Cancelar' }).click();

  // O dono (admin) vem com o padrão dele (1080p60) e transmite.
  await d.getByRole('button', { name: 'Transmitir tela', exact: true }).click();
  const seletor = d.getByRole('dialog', { name: 'Transmitir tela' });
  await expect(seletor.getByLabel('1080p60')).toBeChecked();
  await seletor.getByRole('region', { name: 'Telas' }).getByRole('button').first().click();
  await expect(d.getByRole('region', { name: 'Sua transmissão' })).toBeVisible({ timeout: 15_000 });
  const aviso = a.getByRole('region', { name: 'Transmissão de dono' });
  await aviso.getByRole('button', { name: 'Assistir' }).click({ timeout: 15_000 });
  const tela = a.getByLabel('Tela de dono');
  await expect.poll(() => tela.evaluate((v: HTMLVideoElement) => v.videoWidth), { timeout: 15_000 }).toBeGreaterThan(0);
  // Nunca acima de 1920×1080 (pode ser menor se a tela do computador for menor).
  expect(await tela.evaluate((v: HTMLVideoElement) => Math.max(v.videoWidth, v.videoHeight))).toBeLessThanOrEqual(1920);

  const registro = servidor.banco.prepare("SELECT detalhes FROM auditoria WHERE tipo = 'tela_iniciou' ORDER BY id DESC LIMIT 1").get() as { detalhes: string };
  expect(JSON.parse(registro.detalhes).qualidade).toBe('1080p60');

  await dono.app.close();
  await ana.app.close();
});

test('CA-42, CA-46: a voz volta sozinha depois de o servidor de mídia cair; só o servidor configurado na rede', async () => {
  test.setTimeout(150_000);
  const dono = await entrar('dono', true);
  await servidor.inject({ method: 'POST', url: '/api/auth/cadastro', payload: { convite: CONVITE, usuario: 'ana', senha: 'Senha-forte-1' } });
  const ana = await entrar('ana', false);
  await dono.janela.getByRole('button', { name: 'Criar canal de voz' }).click();
  await dono.janela.getByLabel('Nome do novo canal de voz').fill('Papo');
  await dono.janela.getByRole('button', { name: 'Criar', exact: true }).click();
  for (const p of [dono, ana]) {
    await p.janela.getByRole('button', { name: 'Entrar no canal de voz Papo' }).click();
    await expect(p.janela.getByRole('region', { name: 'Conexão de voz' })).toContainText('Voz conectada', { timeout: 15_000 });
  }
  await expect(ana.janela.locator('[data-testid="audios-voz"] audio')).toHaveCount(1, { timeout: 15_000 });

  // CA-42: o LiveKit reinicia (queda da mídia); o chat segue e a voz volta sem ação manual.
  const conteiner = execFileSync('docker', ['ps', '--filter', 'publish=7880', '--format', '{{.Names}}']).toString().trim().split('\n')[0]!;
  // O servidor de mídia fica fora do ar alguns segundos: aparece o aviso; volta e a sala reconecta sozinha.
  // (pause congela o processo: as conexões ficam penduradas, como numa queda de rede de verdade)
  execFileSync('docker', ['pause', conteiner]);
  try {
    await expect(dono.janela.getByRole('region', { name: 'Conexão de voz' })).toContainText('Reconectando à voz', { timeout: 45_000 });
    await print(dono.janela, 'T23-reconectando-voz');
  } finally {
    execFileSync('docker', ['unpause', conteiner]);
  }
  await expect(dono.janela.getByRole('region', { name: 'Conexão de voz' })).toContainText('Voz conectada', { timeout: 60_000 });
  await expect(ana.janela.getByRole('region', { name: 'Conexão de voz' })).toContainText('Voz conectada', { timeout: 60_000 });
  await expect(ana.janela.locator('[data-testid="audios-voz"] audio')).toHaveCount(1, { timeout: 30_000 });
  await print(dono.janela, 'T23-voz-de-volta');
  // O chat de texto não caiu junto.
  await dono.janela.getByLabel('Mensagem para #geral').fill('ainda aqui');
  await dono.janela.getByLabel('Mensagem para #geral').press('Enter');
  await expect(ana.janela.getByText('ainda aqui')).toBeVisible();

  // CA-46: tudo o que o app pediu foi para o servidor configurado (127.0.0.1); nada bloqueado.
  const vistos = await dono.app.evaluate(() => (globalThis as unknown as { __redeVista: { url: string; ok: boolean }[] }).__redeVista);
  const deRede = vistos.filter((v) => /^(https?|wss?):/.test(v.url));
  expect(deRede.length).toBeGreaterThan(5);
  expect(deRede.filter((v) => !v.ok)).toEqual([]);
  expect([...new Set(deRede.map((v) => new URL(v.url).hostname))]).toEqual(['127.0.0.1']);

  await dono.app.close();
  await ana.app.close();
});

/** Ociosidade da medida de RAM (a especificação pede 5 min; o padrão aqui é 30 s). */
const OCIOSO_MS = Number(globalThis.process?.['env']?.['TOFALANDO_RAM_OCIOSO_MS'] ?? 30_000);

test('CA-45: app logado e ocioso usa menos de 300 MB somando os processos (PSS)', async () => {
  test.setTimeout(400_000);
  const dono = await entrar('dono', true);
  await dono.janela.waitForTimeout(OCIOSO_MS);
  const pids = await dono.app.evaluate(({ app }) => app.getAppMetrics().map((p) => p.pid));
  const { readFileSync } = await import('node:fs');
  // PSS: divide as páginas compartilhadas entre os processos (o workingSet as contaria várias vezes).
  const total = pids.reduce((soma, pid) => soma + Number(/Pss:\s+(\d+)/.exec(readFileSync(`/proc/${pid}/smaps_rollup`, 'utf8'))![1]) / 1024, 0);
  test.info().annotations.push({ type: 'RAM ociosa (PSS)', description: `${Math.round(total)} MB após ${OCIOSO_MS / 1000} s` });
  expect(total).toBeLessThan(300);
  await dono.app.close();
});
