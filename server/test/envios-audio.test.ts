import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { io as conectar, type Socket } from 'socket.io-client';
import { AUDIOS_LOJA_MAX, type AvisoEnvioDto, type CatalogoLojaDto, type EnvioAdminDto, type EnvioDto, type EventosCliente, type EventosServidor, type MeusEnviosDto, type OlaPayload } from '@tofalando/shared';
import { creditar } from '../src/dominio/loja.js';
import { listarAuditoria } from '../src/dominio/auditoria.js';
import { appTeste, cadastrar } from './apoio.js';
import { wav } from './audio-teste.js';

/** relatar-bugs-e-melhorias, T2: áudio sugerido, aviso da decisão e contador do administrador. */
type Cliente = Socket<EventosServidor, EventosCliente>;
type Conta = { token: string; usuario: { id: number } };
let app: FastifyInstance | undefined;
const sockets: Cliente[] = [];
afterEach(async () => {
  for (const s of sockets.splice(0)) s.close();
  await app?.close();
  app = undefined;
});

async function preparar(extra: Record<string, string> = {}) {
  app = await appTeste(extra);
  const dono = (await cadastrar(app, 'dono')).json() as Conta;
  const ana = (await cadastrar(app, 'ana')).json() as Conta;
  const beto = (await cadastrar(app, 'beto')).json() as Conta;
  const auth = (c: Conta) => ({ authorization: `Bearer ${c.token}` });
  const pedir = (c: Conta, method: 'GET' | 'POST' | 'DELETE', url: string, payload?: object) => app!.inject({ method, url, headers: auth(c), ...(payload ? { payload } : {}) });
  const sugerir = (c: Conta, nome: string | undefined, arquivo: Buffer | undefined) => {
    const b = '----envio' + Math.random().toString(16).slice(2);
    const partes: Buffer[] = [];
    if (nome !== undefined) partes.push(Buffer.from(`--${b}\r\nContent-Disposition: form-data; name="nome"\r\n\r\n${nome}\r\n`));
    if (arquivo) partes.push(Buffer.from(`--${b}\r\nContent-Disposition: form-data; name="arquivo"; filename="a.wav"\r\nContent-Type: audio/wav\r\n\r\n`), arquivo, Buffer.from('\r\n'));
    partes.push(Buffer.from(`--${b}--\r\n`));
    return app!.inject({ method: 'POST', url: '/api/envios/audio', payload: Buffer.concat(partes), headers: { ...auth(c), 'content-type': `multipart/form-data; boundary=${b}` } });
  };
  const decidir = (id: number, corpo: object) => pedir(dono, 'POST', `/api/admin/envios/${id}/decidir`, corpo);
  const catalogo = async (c: Conta) => (await pedir(c, 'GET', '/api/loja')).json() as CatalogoLojaDto;
  const meus = async (c: Conta) => ((await pedir(c, 'GET', '/api/envios')).json() as MeusEnviosDto).envios;
  const arquivos = () => readdirSync(app!.armazem.pasta);
  return { dono, ana, beto, pedir, sugerir, decidir, catalogo, meus, arquivos };
}

async function abrir(c: Conta): Promise<{ s: Cliente; ola: OlaPayload }> {
  if (!app!.server.listening) await app!.listen({ port: 0, host: '127.0.0.1' });
  const s = conectar(`http://127.0.0.1:${(app!.server.address() as AddressInfo).port}`, { auth: { token: c.token }, transports: ['websocket'], reconnection: false, forceNew: true }) as Cliente;
  sockets.push(s);
  return { s, ola: await new Promise<OlaPayload>((r) => s.once('ola', r)) };
}

describe('envios: áudio sugerido', () => {
  it('CA-13: pendente fica fora da loja; só o autor e o administrador o veem', async () => {
    const { dono, ana, beto, pedir, sugerir, catalogo, meus } = await preparar();
    const r = await sugerir(ana, 'Trovão', wav(2));
    expect(r.statusCode).toBe(201);
    expect(r.json()).toMatchObject({ tipo: 'audio', texto: 'Trovão', situacao: 'pendente', pontos: 0, duracaoMs: 2000, url: expect.stringMatching(/^\/files\/[0-9a-f]{32}\.wav$/) });
    for (const c of [dono, ana, beto]) expect((await catalogo(c)).audios).toEqual([]);
    expect((await abrir(dono)).ola.audiosLoja).toEqual([]);
    expect(await meus(ana)).toHaveLength(1);
    expect(await meus(beto)).toEqual([]);
    expect((await pedir(dono, 'GET', '/api/admin/envios')).json()).toEqual([expect.objectContaining({ texto: 'Trovão', autor: { id: ana.usuario.id, nome: 'ana' }, url: r.json().url })]);
  });

  it('CA-14: aprovar exige a raridade, põe à venda pelo preço dela e não dá pontos nem o áudio ao autor', async () => {
    const { ana, pedir, sugerir, decidir, catalogo, meus } = await preparar();
    const { id, url } = (await sugerir(ana, 'Trovão', wav(1))).json() as EnvioDto;
    expect((await decidir(id, { decisao: 'aprovar' })).statusCode).toBe(400);
    expect((await decidir(id, { decisao: 'aprovar', raridade: 'mitico' })).statusCode).toBe(400);
    expect((await meus(ana))[0]).toMatchObject({ situacao: 'pendente', url });
    const ok = await decidir(id, { decisao: 'aprovar', raridade: 'raro' });
    expect(ok.json()).toMatchObject({ situacao: 'aprovado', pontos: 0 });
    expect(ok.json()).not.toHaveProperty('url');
    const c = await catalogo(ana);
    expect(c.audios).toEqual([{ id: expect.any(Number), nome: 'Trovão', raridade: 'raro', duracaoMs: 1000, url }]);
    expect(c.estado).toMatchObject({ saldo: 0, audiosIds: [] });
    expect(existsSync(join(app!.armazem.pasta, url!.replace('/files/', '')))).toBe(true);
    const comprar = () => pedir(ana, 'POST', '/api/loja/comprar', { tipo: 'audio', audioId: c.audios![0]!.id });
    expect((await comprar()).statusCode).toBe(409);
    creditar(app!.banco, ana.usuario.id, 300, null);
    expect((await comprar()).json()).toMatchObject({ saldo: 0 });
    expect(listarAuditoria(app!.banco).registros.find((x) => x.tipo === 'envio_aprovado')?.detalhes).toEqual({ envio: 'audio', audio: 'Trovão', raridade: 'raro' });
  });

  it('CA-15: negar apaga o arquivo e não põe na loja', async () => {
    const { ana, sugerir, decidir, catalogo, meus, arquivos } = await preparar();
    const { id } = (await sugerir(ana, 'Trovão', wav(1))).json() as EnvioDto;
    expect(arquivos()).toHaveLength(1);
    expect((await decidir(id, { decisao: 'negar', mensagem: 'Muito alto.' })).statusCode).toBe(200);
    expect(arquivos()).toEqual([]);
    expect((await catalogo(ana)).audios).toEqual([]);
    expect((await meus(ana))[0]).toMatchObject({ situacao: 'negado', mensagem: 'Muito alto.' });
    expect((await meus(ana))[0]).not.toHaveProperty('url');
  });

  it('CA-16: com 2 pendentes o terceiro é recusado sem gravar; decidir libera a vaga', async () => {
    const { ana, sugerir, decidir, arquivos } = await preparar();
    const { id } = (await sugerir(ana, 'Um', wav(1))).json() as EnvioDto;
    await sugerir(ana, 'Dois', wav(1));
    const terceiro = await sugerir(ana, 'Três', wav(1));
    expect(terceiro.statusCode).toBe(409);
    expect(terceiro.json()).toMatchObject({ erro: 'limite_pendentes' });
    expect(arquivos()).toHaveLength(2);
    await decidir(id, { decisao: 'negar' });
    expect((await sugerir(ana, 'Três', wav(1))).statusCode).toBe(201);
  });

  it('CA-17: arquivo que não é áudio, longo, grande, ausente ou sem nome é recusado e nada fica guardado', async () => {
    const { ana, sugerir, meus, arquivos } = await preparar();
    expect((await sugerir(ana, 'X', Buffer.from('<html>oi</html>'))).statusCode).toBe(415);
    expect((await sugerir(ana, 'X', wav(15))).statusCode).toBe(422);
    expect((await sugerir(ana, 'X', Buffer.alloc(2 * 1024 * 1024 + 1))).statusCode).toBe(413);
    expect((await sugerir(ana, 'X', undefined)).statusCode).toBe(400);
    expect((await sugerir(ana, undefined, wav(1))).statusCode).toBe(400);
    expect((await sugerir(ana, 'a'.repeat(33), wav(1))).statusCode).toBe(400);
    expect(arquivos()).toEqual([]);
    expect(await meus(ana)).toEqual([]);
  });

  it('com a loja cheia o áudio continua pendente e pode ser decidido depois', async () => {
    const { dono, ana, sugerir, decidir, meus, arquivos } = await preparar();
    const { id } = (await sugerir(ana, 'Trovão', wav(1))).json() as EnvioDto;
    const inserir = app!.banco.prepare("INSERT INTO loja_audios (nome, arquivo, duracao_ms, raridade, criado_por, criado_em) VALUES ('a', 'x.wav', 1000, 'comum', ?, 0)");
    for (let i = 0; i < AUDIOS_LOJA_MAX; i++) inserir.run(dono.usuario.id);
    expect((await decidir(id, { decisao: 'aprovar', raridade: 'raro' })).json()).toMatchObject({ erro: 'limite_sons' });
    expect((await meus(ana))[0]).toMatchObject({ situacao: 'pendente', url: expect.any(String) });
    expect(arquivos()).toHaveLength(1);
    app!.banco.prepare('DELETE FROM loja_audios').run();
    expect((await decidir(id, { decisao: 'aprovar', raridade: 'raro' })).statusCode).toBe(200);
  });

  it('remover a conta apaga o áudio pendente do disco', async () => {
    const { dono, ana, pedir, sugerir, arquivos } = await preparar();
    await sugerir(ana, 'Trovão', wav(1));
    expect((await pedir(dono, 'DELETE', `/api/admin/usuarios/${ana.usuario.id}`)).statusCode).toBe(204);
    expect(arquivos()).toEqual([]);
  });
});

describe('envios: avisos em tempo real', () => {
  const BUG = { tipo: 'bug', texto: 'O botão de mutar não volta.' };

  it('CA-5: com o app aberto, só o autor recebe a decisão com a mensagem', async () => {
    const { ana, beto, pedir, decidir } = await preparar();
    const a = await abrir(ana);
    const b = await abrir(beto);
    expect(a.ola.recursos?.envios).toBe(true);
    expect(a.ola.avisosEnvios).toEqual([]);
    const outros: AvisoEnvioDto[] = [];
    b.s.on('envio:decidido', (x) => outros.push(x));
    const { id } = (await pedir(ana, 'POST', '/api/envios', BUG)).json() as EnvioDto;
    const aviso = new Promise<AvisoEnvioDto>((r) => a.s.once('envio:decidido', r));
    await decidir(id, { decisao: 'negar', mensagem: 'Não é bug.' });
    expect(await aviso).toEqual({ id, tipo: 'bug', situacao: 'negado', texto: BUG.texto, pontos: 0, mensagem: 'Não é bug.' });
    expect(outros).toEqual([]);
  });

  it('CA-6: com o app fechado, os avisos vêm na entrada, na ordem das decisões, até serem vistos', async () => {
    const { ana, pedir, sugerir, decidir } = await preparar();
    const bug = (await pedir(ana, 'POST', '/api/envios', BUG)).json() as EnvioDto;
    const audio = (await sugerir(ana, 'Trovão', wav(1))).json() as EnvioDto;
    // A melhoria não passa por decisão: nunca vira aviso.
    await pedir(ana, 'POST', '/api/envios', { ...BUG, tipo: 'melhoria' });
    await decidir(audio.id, { decisao: 'aprovar', raridade: 'comum' });
    await new Promise((r) => setTimeout(r, 5));
    await decidir(bug.id, { decisao: 'aprovar' });
    expect((await abrir(ana)).ola.avisosEnvios).toMatchObject([
      { id: audio.id, tipo: 'audio', situacao: 'aprovado', texto: 'Trovão' },
      { id: bug.id, tipo: 'bug', situacao: 'aprovado', pontos: 800 },
    ]);
    await pedir(ana, 'POST', `/api/envios/${audio.id}/visto`);
    expect((await abrir(ana)).ola.avisosEnvios!.map((x) => x.id)).toEqual([bug.id]);
    await pedir(ana, 'POST', `/api/envios/${bug.id}/visto`);
    expect((await abrir(ana)).ola.avisosEnvios).toEqual([]);
  });

  it('contador: só o dono recebe, nem outro administrador; sobe com o envio e desce com a decisão', async () => {
    const { dono, ana, pedir, decidir } = await preparar();
    app!.banco.prepare("UPDATE membros SET cargo = 'admin' WHERE comunidade_id = 1 AND usuario_id = ?").run(ana.usuario.id);
    const d = await abrir(dono);
    const a = await abrir(ana);
    expect(d.ola.enviosPendentes).toBe(0);
    expect(a.ola).not.toHaveProperty('enviosPendentes');
    const doMembro: number[] = [];
    a.s.on('envios:pendentes', (n) => doMembro.push(n));
    const proximo = () => new Promise<number>((r) => d.s.once('envios:pendentes', r));
    let total = proximo();
    const { id } = (await pedir(ana, 'POST', '/api/envios', BUG)).json() as EnvioAdminDto;
    expect(await total).toBe(1);
    expect((await abrir(dono)).ola.enviosPendentes).toBe(1);
    total = proximo();
    await decidir(id, { decisao: 'negar' });
    expect(await total).toBe(0);
    expect(doMembro).toEqual([]);
  });
});
