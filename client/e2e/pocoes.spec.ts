import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';
import { _electron as electron, expect, test, type ElectronApplication, type Page } from '@playwright/test';
import type { FastifyInstance } from 'fastify';
import { io, type Socket } from 'socket.io-client';

/** pocoes-e-bonus: compra de impulso, escudo e caos pela loja, painel com o que vale agora, e o aviso de quem foi roubado. */
const principal = join(__dirname, '../out/main/index.js');
const CONVITE = 'convite-e2e';

let pasta: string;
let servidor: FastifyInstance & { banco: unknown; tempoReal: { avisarLoja(id: number): void } };
let url: string;
const abertos: ElectronApplication[] = [];
const sockets: Socket[] = [];
const tokens: Record<string, string> = {};
const ids: Record<string, number> = {};

test.beforeEach(async () => {
  pasta = mkdtempSync(join(tmpdir(), 'tofalando-e2e-pocoes-'));
  const { construirApp } = await import('../../server/dist/app.js');
  const { lerConfig } = await import('../../server/dist/config.js');
  // Faixa do caos mínima: o resultado fica entre -1 e +1 e o saldo é previsível. Sequência a +7% por dia (explicar-bonus:
  // o número que o app mostra vem do servidor). O Larápio sempre dá o prêmio raro (larapio-premio-raro: o golpe de mestre).
  servidor = (await construirApp(
    lerConfig({ LOG: 'false', BANCO: ':memory:', CODIGO_CONVITE: CONVITE, TENTATIVAS_POR_MINUTO: '1000', POCAO_CAOS_FAIXA: '1', BONUS_SEQUENCIA_PCT_DIA: '7', POCAO_ROUBADA_PREMIO_POR_MIL: '1000' }),
  )) as typeof servidor;
  await servidor.listen({ port: 0, host: '127.0.0.1' });
  url = `http://127.0.0.1:${(servidor.server.address() as AddressInfo).port}`;
  for (const usuario of ['dono', 'ana', 'beto']) {
    const r = await servidor.inject({ method: 'POST', url: '/api/auth/cadastro', payload: { convite: CONVITE, usuario, senha: 'Senha-forte-1' } });
    expect(r.statusCode, `cadastro de ${usuario}`).toBe(201);
    tokens[usuario] = r.json().token as string;
    ids[usuario] = r.json().usuario.id as number;
  }
});

test.afterEach(async () => {
  for (const s of sockets.splice(0)) s.close();
  await Promise.all(abertos.splice(0).map((a) => a.close().catch(() => undefined)));
  await servidor.close();
  rmSync(pasta, { recursive: true, force: true });
});

async function creditar(usuarioId: number, pontos: number) {
  const { creditar: creditarNoBanco } = await import('../../server/dist/dominio/loja.js');
  creditarNoBanco(servidor.banco as Parameters<typeof creditarNoBanco>[0], usuarioId, pontos, null);
  servidor.tempoReal.avisarLoja(usuarioId);
}

/** Conexão de tempo real sem app (outra pessoa, ou a presença de voz da Ana sem LiveKit). */
async function conectar(usuario: string): Promise<Socket> {
  const s = io(url, { auth: { token: tokens[usuario] }, transports: ['websocket'], reconnection: false, forceNew: true });
  sockets.push(s);
  await new Promise((r) => s.once('ola', r));
  return s;
}
const pedir = (s: Socket, evento: string, dados: unknown) =>
  new Promise<{ ok: boolean; valor?: unknown }>((r) => s.emit(evento, dados, r));

async function entrarComoAna(): Promise<Page> {
  const app = await electron.launch({ args: [principal], env: { ...process.env, TOFALANDO_USER_DATA: join(pasta, 'ana') } });
  abertos.push(app);
  const j = await app.firstWindow();
  await j.getByLabel('Endereço do servidor').fill(url);
  await j.getByRole('button', { name: 'Conectar' }).click();
  await j.getByLabel('Nome de usuário').fill('ana');
  await j.getByLabel('Senha', { exact: true }).fill('Senha-forte-1');
  await j.getByRole('button', { name: 'Entrar' }).click();
  await expect(j.getByTestId('usuario-logado')).toHaveText('Olá, ana');
  return j;
}

test('poções: impulso, escudo e caos pela loja; painel e extrato; aviso de roubo com nome e valor', async () => {
  const j = await entrarComoAna();
  await creditar(ids.ana!, 3000);
  await expect(j.getByTestId('saldo-painel')).toHaveText('3.000');
  await j.getByRole('button', { name: /pontos, abrir a loja/ }).click();
  await expect(j.getByRole('heading', { name: 'Poções', level: 2 })).toBeVisible();
  const pocao = (nome: string) => j.getByRole('listitem').filter({ has: j.getByRole('heading', { name: nome, level: 3 }) });
  const comprar = async (nome: string) => {
    await pocao(nome).getByRole('button', { name: /^Comprar por/ }).click();
    await j.getByRole('dialog', { name: 'Confirmar compra' }).getByRole('button', { name: 'Comprar', exact: true }).click();
  };
  const painel = j.getByTestId('indicadores-pontos');

  // CA-29: impulso ativo no painel, com o multiplicador e os minutos de voz que restam.
  await comprar('Poção de impulso');
  await expect(j.getByRole('status')).toHaveText('Poção de impulso ativa: seus pontos em voz rendem mais.');
  await expect(j.getByTestId('saldo-painel')).toHaveText('2.400');
  await expect(painel).toContainText('Impulso ×3 · 120 min');

  await comprar('Escudo');
  await expect(painel).toContainText('Escudo guardado');
  await expect(pocao('Escudo').getByRole('button', { name: 'Você já tem um escudo' })).toBeDisabled();

  // Caos: o resultado aparece (sem faixa), o escudo é gasto e a poção trava até amanhã.
  await comprar('Poção do caos');
  await expect(j.getByRole('status')).toContainText(/caos/);
  await expect(j.getByRole('status')).not.toContainText(/2\.?000|faixa/);
  await expect(painel).not.toContainText('Escudo guardado');
  await expect(pocao('Poção do caos').getByRole('button', { name: 'Já usada hoje' })).toBeDisabled();
  await expect(j.getByRole('list', { name: 'Extrato' })).toContainText('Poção do caos');
  const saldoAntes = Number((await j.getByTestId('saldo-painel').textContent())!.replace(/\D/g, ''));
  expect(saldoAntes).toBeGreaterThanOrEqual(1100);
  expect(saldoAntes).toBeLessThanOrEqual(1101);

  // CA-26 (lado da vítima): Beto, no mesmo canal de voz, compra a poção roubada; o app da Ana avisa quem roubou e quanto.
  const dono = await conectar('dono');
  const sala = ((await pedir(dono, 'canal:criar', { tipo: 'voz', nome: 'Sala' })).valor as { id: number }).id;
  const beto = await conectar('beto');
  const anaVoz = await conectar('ana');
  for (const s of [beto, anaVoz]) expect((await pedir(s, 'voz:estado', { canalVozId: sala, mudo: false, surdo: true, camera: false })).ok).toBe(true);
  await creditar(ids.beto!, 1000);
  const r = await servidor.inject({ method: 'POST', url: '/api/loja/pocao', headers: { authorization: `Bearer ${tokens.beto}` }, payload: { tipo: 'roubada' } });
  expect(r.statusCode).toBe(200);
  const valor = (r.json() as { resultado: { valor: number; vitima: { nome: string } } }).resultado;
  expect(valor.vitima.nome).toBe('ana');
  const aviso = j.getByTestId('aviso-roubo');
  // larapio-premio-raro (CA-8): com o prêmio raro, o aviso da vítima é o "Golpe de mestre!" (a Ana tem saldo, então algo é levado).
  expect(valor.valor).toBeGreaterThan(0);
  await expect(aviso).toContainText(`Golpe de mestre! beto roubou ${valor.valor.toLocaleString('pt-BR')}`);
  await expect(j.getByTestId('saldo-painel')).toHaveText((saldoAntes - valor.valor).toLocaleString('pt-BR'));
  if (valor.valor > 0) await expect(j.getByRole('list', { name: 'Extrato' })).toContainText('beto roubou de você');
  // O aviso some sozinho.
  await expect(aviso).toBeHidden({ timeout: 12_000 });
});

/** pocoes-animadas: frascos girando nos cards, parados com "reduzir movimento", o do caos no resultado e prints de cada tema. */
test('frascos das poções: animados, parados com movimento reduzido, no resultado e em cada tema', async () => {
  const PRINTS = join(__dirname, '../../docs/demandas/pocoes-animadas/prints');
  const j = await entrarComoAna();
  await creditar(ids.ana!, 3000);
  await expect(j.getByTestId('saldo-painel')).toHaveText('3.000');
  await j.getByRole('button', { name: /pontos, abrir a loja/ }).click();
  const titulo = j.getByRole('heading', { name: 'Poções', level: 2 });
  await titulo.scrollIntoViewIfNeeded();
  const frascos = j.locator('.loja-pocoes svg.frasco');
  await expect(frascos).toHaveCount(5);
  expect(await frascos.evaluateAll((s) => s.map((e) => e.getAttribute('data-frasco')))).toEqual(['impulso', 'grupo', 'caos', 'escudo', 'roubada']);
  // Animações rodando de fato: as do frasco, sem a classe de pausa (a pausa vem do IntersectionObserver).
  const animacoes = () =>
    frascos.evaluateAll((s) =>
      s.map((e) => (e.classList.contains('frasco-pausado') ? 0 : e.getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length)),
    );

  // CA-3: todos giram e o líquido se mexe; o frasco está sempre em pé (mais alto que largo).
  // CA-9: fora da tela o frasco pausa; à vista, anima.
  for (let n = 0; n < 5; n++) {
    await frascos.nth(n).scrollIntoViewIfNeeded();
    await expect.poll(async () => (await animacoes())[n]).toBeGreaterThan(0);
  }
  for (const caixa of await frascos.evaluateAll((s) => s.map((e) => e.getBoundingClientRect().toJSON() as DOMRect))) {
    expect(caixa.height).toBeGreaterThan(caixa.width);
  }

  // CA-8: a loja em cada tema (neon é o padrão, sem atributo).
  for (const tema of ['neon', 'breu', 'aurora', 'cinzas', 'arcano', 'gibi']) {
    await j.evaluate((t) => (document.documentElement.dataset.tema = t), tema);
    await j.locator('.loja-pocoes').screenshot({ path: join(PRINTS, `loja-pocoes-${tema}.png`) });
  }
  await j.evaluate(() => delete document.documentElement.dataset.tema);

  // CA-4: com "reduzir movimento", nada anima.
  await j.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(async () => (await animacoes()).reduce((a, b) => a + b, 0)).toBe(0);
  await j.emulateMedia({ reducedMotion: 'no-preference' });

  // CA-5 e CA-6: o frasco grande na confirmação e o do caos no aviso do resultado.
  await j.getByRole('listitem').filter({ has: j.getByRole('heading', { name: 'Poção do caos', level: 3 }) }).getByRole('button', { name: /^Comprar por/ }).click();
  const dialogo = j.getByRole('dialog', { name: 'Confirmar compra' });
  await expect(dialogo.locator('svg.frasco-grande[data-frasco="caos"]')).toBeVisible();
  await dialogo.getByRole('button', { name: 'Comprar', exact: true }).click();
  const status = j.getByRole('status').filter({ hasText: /caos/ });
  await expect(status.locator('svg.frasco[data-frasco="caos"]')).toBeVisible();
  await j.screenshot({ path: join(PRINTS, 'resultado-caos.png') });
});

/** explicar-bonus: a dica da sequência no painel e "Como ganhar pontos" com os números do servidor. */
test('explicação dos bônus: dica no painel e na loja com os números do servidor', async () => {
  const PRINTS = join(__dirname, '../../docs/demandas/explicar-bonus/prints');
  const j = await entrarComoAna();
  await creditar(ids.ana!, 100);
  // Três dias seguidos até ontem: hoje vale +21% (7% por dia, do servidor).
  const { diaAnterior, diaDe } = await import('../../server/dist/dominio/dia.js');
  (servidor.banco as { prepare(sql: string): { run(...a: unknown[]): unknown } })
    .prepare('UPDATE pontos_saldos SET seq_dias = 3, seq_ultimo_dia = ? WHERE usuario_id = ?')
    .run(diaAnterior(diaDe(Date.now())), ids.ana!);
  servidor.tempoReal.avisarLoja(ids.ana!);
  const item = j.getByRole('button', { name: 'Sequência 3 dias +21%' });
  await expect(item).toBeVisible();

  // CA-1, CA-2, CA-6: ao passar o mouse, a dica aparece inteira, dentro da janela e da coluna, com os números.
  const dica = j.getByRole('tooltip');
  await expect(dica).toBeHidden();
  await item.hover();
  await expect(dica).toBeVisible();
  await expect(dica).toContainText('pelo menos 10 min na voz com alguém');
  await expect(dica).toContainText('+7% por dia');
  await expect(dica).toContainText('Hoje: +21%.');
  const caixa = (await dica.boundingBox())!;
  const coluna = (await j.locator('.coluna-esquerda').boundingBox())!;
  expect(caixa.x).toBeGreaterThanOrEqual(coluna.x);
  expect(caixa.x + caixa.width).toBeLessThanOrEqual(coluna.x + coluna.width);
  expect(caixa.y).toBeGreaterThanOrEqual(0);
  await j.screenshot({ path: join(PRINTS, 'dica-sequencia.png') });

  // CA-4: pelo teclado também; Esc fecha.
  await j.mouse.move(600, 300);
  await expect(dica).toBeHidden();
  await item.focus();
  await expect(dica).toBeVisible();
  await j.keyboard.press('Escape');
  await expect(dica).toBeHidden();

  // CA-5: a loja explica a sequência com os mesmos números.
  await j.getByRole('button', { name: /pontos, abrir a loja/ }).click();
  const como = j.locator('section.loja-como');
  await expect(como).toContainText('+7% por dia nos pontos de voz, até +50%');
  await expect(como).toContainText('Transmitir a tela jogando rende +50%');
  await como.screenshot({ path: join(PRINTS, 'como-ganhar.png') });
});

