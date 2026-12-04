import { afterEach, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import type { FastifyInstance } from 'fastify';
import { io as conectar, type Socket } from 'socket.io-client';
import type { CanalDto, EventosCliente, EventosServidor, OlaPayload } from '@tofalando/shared';
import { listarAuditoria } from '../src/dominio/auditoria.js';
import { appTeste, cadastrar } from './apoio.js';

type Cliente = Socket<EventosServidor, EventosCliente>;
let app: FastifyInstance | undefined;
const sockets: Cliente[] = [];
afterEach(async () => {
  for (const s of sockets.splice(0)) s.close();
  await app?.close();
  app = undefined;
});

async function preparar() {
  app = await appTeste();
  await app.listen({ port: 0, host: '127.0.0.1' });
  const url = `http://127.0.0.1:${(app.server.address() as AddressInfo).port}`;
  const dono = (await cadastrar(app, 'dono')).json().token as string;
  const ana = (await cadastrar(app, 'ana')).json().token as string;
  const abrir = async (token: string) => {
    const s: Cliente = conectar(url, { auth: { token }, transports: ['websocket'], reconnection: false, forceNew: true });
    sockets.push(s);
    const ola = await new Promise<OlaPayload>((r) => s.once('ola', r));
    return { s, ola };
  };
  return { dono: { ...(await abrir(dono)), token: dono }, ana: { ...(await abrir(ana)), token: ana }, abrir };
}

const pedir = <K extends keyof EventosCliente>(s: Cliente, evento: K, dados: Parameters<EventosCliente[K]>[0]) =>
  new Promise<{ ok: boolean; valor?: unknown; erro?: string }>((r) => (s.emit as (e: string, d: unknown, a: (x: never) => void) => void)(evento, dados, r));

describe('canais (RF-7)', () => {
  it('servidor novo já tem um canal de texto e um de voz no retrato inicial', async () => {
    const { dono } = await preparar();
    expect(dono.ola.canais.map((c) => `${c.tipo}:${c.nome}`)).toEqual(['texto:geral', 'voz:Sala 1']);
  });

  it('CA-12: membro cria e renomeia; o outro vê em menos de 2 s', async () => {
    const { dono, ana } = await preparar();
    const inicio = Date.now();
    const criadoNoDono = new Promise<CanalDto>((r) => dono.s.once('canal:criado', r));
    const criado = await pedir(ana.s, 'canal:criar', { tipo: 'texto', nome: '  jogos  ' });
    expect(criado).toMatchObject({ ok: true, valor: { tipo: 'texto', nome: 'jogos', posicao: 2 } });
    expect(await criadoNoDono).toEqual((criado as { valor: CanalDto }).valor);

    const id = (criado.valor as CanalDto).id;
    const renomeadoNoDono = new Promise<CanalDto>((r) => dono.s.once('canal:renomeado', r));
    expect(await pedir(ana.s, 'canal:renomear', { id, nome: 'jogatina' })).toMatchObject({ ok: true, valor: { id, nome: 'jogatina' } });
    expect(await renomeadoNoDono).toMatchObject({ id, nome: 'jogatina' });
    expect(Date.now() - inicio).toBeLessThan(2000);
  });

  it('CA-13 / RN-7: membro não remove; admin remove e todos são avisados', async () => {
    const { dono, ana } = await preparar();
    const id = dono.ola.canais[0]!.id;
    await new Promise((r) => dono.s.emit('mensagem:enviar', { destino: { canalId: id }, texto: 'vai sumir' }, r as never));
    const contarMensagens = () => (app!.banco.prepare('SELECT COUNT(*) AS n FROM mensagens WHERE canal_id = ?').get(id) as { n: number }).n;
    expect(contarMensagens()).toBe(1);
    expect(await pedir(ana.s, 'canal:remover', { id })).toEqual({ ok: false, erro: 'Seu cargo não permite remover canais.' });
    const removidoNaAna = new Promise<{ id: number }>((r) => ana.s.once('canal:removido', r));
    expect(await pedir(dono.s, 'canal:remover', { id })).toEqual({ ok: true, valor: undefined });
    expect(await removidoNaAna).toEqual({ id });
    // RN-8: o histórico do canal sai junto.
    expect(contarMensagens()).toBe(0);
    expect(await pedir(dono.s, 'canal:remover', { id })).toMatchObject({ ok: false, erro: 'Canal não encontrado.' });
  });

  it('valida tipo, nome e id', async () => {
    const { ana } = await preparar();
    expect(await pedir(ana.s, 'canal:criar', { tipo: 'video' as never, nome: 'x' })).toMatchObject({ ok: false, erro: 'Tipo de canal inválido.' });
    expect(await pedir(ana.s, 'canal:criar', { tipo: 'voz', nome: '   ' })).toMatchObject({ ok: false, erro: 'Informe o nome do canal.' });
    expect(await pedir(ana.s, 'canal:renomear', { id: 'a' as never, nome: 'x' })).toMatchObject({ ok: false, erro: 'Canal inválido.' });
    expect(await pedir(ana.s, 'canal:renomear', { id: 999, nome: 'x' })).toMatchObject({ ok: false, erro: 'Canal não encontrado.' });
  });

  it('CA-50 (T8): criado, renomeado e removido na auditoria com o nome do canal no momento', async () => {
    const { dono, ana } = await preparar();
    const criado = (await pedir(ana.s, 'canal:criar', { tipo: 'voz', nome: 'Sala 2' })).valor as CanalDto;
    await pedir(ana.s, 'canal:renomear', { id: criado.id, nome: 'Squad' });
    await pedir(ana.s, 'canal:renomear', { id: criado.id, nome: 'Squad' });
    await pedir(dono.s, 'canal:remover', { id: criado.id });
    const registros = listarAuditoria(app!.banco, { canal: criado.id }).registros;
    expect(registros.map((r) => [r.tipo, r.ator?.nome, r.canal?.nome, r.detalhes])).toEqual([
      ['canal_removido', 'dono', 'Squad', { tipoCanal: 'voz' }],
      ['canal_renomeado', 'ana', 'Squad', { nomeAnterior: 'Sala 2' }],
      ['canal_criado', 'ana', 'Sala 2', { tipoCanal: 'voz' }],
    ]);
  });

  describe('reordenar-canais', () => {
    const auth = (token: string) => ({ authorization: `Bearer ${token}` });
    /** Sala 1, AFK e Sala 2, nessa ordem, com a AFK configurada. */
    async function tresSalas() {
      const p = await preparar();
      const sala1 = p.dono.ola.canais.find((c) => c.tipo === 'voz')!;
      const afk = (await pedir(p.dono.s, 'canal:criar', { tipo: 'voz', nome: 'AFK' })).valor as CanalDto;
      const sala2 = (await pedir(p.dono.s, 'canal:criar', { tipo: 'voz', nome: 'Sala 2' })).valor as CanalDto;
      const r = await app!.inject({ method: 'PATCH', url: '/api/comunidade/afk', headers: auth(p.dono.token), payload: { canalId: afk.id, minutos: 15 } });
      expect(r.statusCode).toBe(200);
      return { ...p, sala1, afk, sala2 };
    }
    const nomes = (canais: CanalDto[], tipo = 'voz') => canais.filter((c) => c.tipo === tipo).map((c) => c.nome);

    it('CA-1, CA-2, CA-7: dono leva a AFK para o fim; a ana vê na hora, o ola novo traz a ordem e a AFK continua AFK', async () => {
      const { dono, ana, afk, abrir } = await tresSalas();
      expect(await pedir(ana.s, 'voz:estado', { canalVozId: afk.id, mudo: false, surdo: false, camera: false })).toMatchObject({ ok: true });
      const naAna = new Promise<{ tipo: string; canais: CanalDto[] }>((r) => ana.s.once('canal:reordenados', r));
      const r = await pedir(dono.s, 'canal:mover', { id: afk.id, posicao: 3 });
      expect(r.ok).toBe(true);
      expect(nomes(r.valor as CanalDto[])).toEqual(['Sala 1', 'Sala 2', 'AFK']);
      expect((r.valor as CanalDto[]).map((c) => c.posicao)).toEqual([1, 2, 3]);
      const aviso = await naAna;
      expect(aviso.tipo).toBe('voz');
      expect(nomes(aviso.canais)).toEqual(['Sala 1', 'Sala 2', 'AFK']);
      const novo = (await abrir(dono.token)).ola;
      expect(nomes(novo.canais)).toEqual(['Sala 1', 'Sala 2', 'AFK']);
      expect(nomes(novo.canais, 'texto')).toEqual(['geral']);
      expect(novo.servidor.afk).toMatchObject({ canalId: afk.id });
      expect(novo.recursos?.reordenarCanais).toBe(true);
      // RN-6: quem estava na AFK continua lá.
      expect(novo.voz.find((v) => v.usuarioId === ana.ola.eu.id)?.canalVozId).toBe(afk.id);
    });

    it('CA-4, CA-5: sem Gerenciar canais é recusado e nada muda; com o cargo, move', async () => {
      const { dono, ana, afk } = await tresSalas();
      const antes = app!.banco.prepare("SELECT id, posicao FROM canais WHERE tipo = 'voz' ORDER BY id").all();
      const avisos: unknown[] = [];
      dono.s.on('canal:reordenados', (p) => avisos.push(p));
      expect(await pedir(ana.s, 'canal:mover', { id: afk.id, posicao: 3 })).toEqual({ ok: false, erro: 'Seu cargo não permite reordenar canais.' });
      expect(app!.banco.prepare("SELECT id, posicao FROM canais WHERE tipo = 'voz' ORDER BY id").all()).toEqual(antes);
      await new Promise((r) => setTimeout(r, 100));
      expect(avisos).toEqual([]);
      const cargo = (
        await app!.inject({ method: 'POST', url: '/api/admin/funcoes', headers: auth(dono.token), payload: { nome: 'Arrumador', cor: '#ff8800', permissoes: ['gerenciar_canais'] } })
      ).json() as { id: number };
      await app!.inject({ method: 'PATCH', url: `/api/admin/usuarios/${ana.ola.eu.id}/funcao`, headers: auth(dono.token), payload: { funcaoId: cargo.id } });
      const r = await pedir(ana.s, 'canal:mover', { id: afk.id, posicao: 1 });
      expect(nomes(r.valor as CanalDto[])).toEqual(['AFK', 'Sala 1', 'Sala 2']);
    });

    it('CA-6: posição inválida, canal inexistente; posição além do fim vai para o fim; texto e voz não se misturam', async () => {
      const { dono, sala1 } = await tresSalas();
      expect(await pedir(dono.s, 'canal:mover', { id: sala1.id, posicao: 0 })).toEqual({ ok: false, erro: 'Posição inválida.' });
      expect(await pedir(dono.s, 'canal:mover', { id: sala1.id, posicao: 'a' as never })).toEqual({ ok: false, erro: 'Posição inválida.' });
      expect(await pedir(dono.s, 'canal:mover', { id: sala1.id, posicao: 1.5 })).toEqual({ ok: false, erro: 'Posição inválida.' });
      expect(await pedir(dono.s, 'canal:mover', { id: 0, posicao: 1 })).toEqual({ ok: false, erro: 'Canal inválido.' });
      expect(await pedir(dono.s, 'canal:mover', { id: 999, posicao: 1 })).toEqual({ ok: false, erro: 'Canal não encontrado.' });
      const r = await pedir(dono.s, 'canal:mover', { id: sala1.id, posicao: 99 });
      expect(nomes(r.valor as CanalDto[])).toEqual(['AFK', 'Sala 2', 'Sala 1']);
      expect((r.valor as CanalDto[]).every((c) => c.tipo === 'voz')).toBe(true);
      const texto = app!.banco.prepare("SELECT nome, posicao FROM canais WHERE tipo = 'texto'").all();
      expect(texto).toEqual([{ nome: 'geral', posicao: 1 }]);
    });

    it('CA-8: canal criado depois de reordenar entra no fim', async () => {
      const { dono, afk } = await tresSalas();
      await pedir(dono.s, 'canal:mover', { id: afk.id, posicao: 1 });
      const nova = (await pedir(dono.s, 'canal:criar', { tipo: 'voz', nome: 'Sala 3' })).valor as CanalDto;
      expect(nova.posicao).toBe(4);
    });

    it('mover para onde já está: avisa a lista, mas não vai para a auditoria', async () => {
      const { dono, ana, afk } = await tresSalas();
      const naAna = new Promise<{ canais: CanalDto[] }>((r) => ana.s.once('canal:reordenados', r));
      const r = await pedir(dono.s, 'canal:mover', { id: afk.id, posicao: 2 });
      expect(nomes(r.valor as CanalDto[])).toEqual(['Sala 1', 'AFK', 'Sala 2']);
      expect(nomes((await naAna).canais)).toEqual(['Sala 1', 'AFK', 'Sala 2']);
      expect(listarAuditoria(app!.banco, { canal: afk.id }).registros.map((x) => x.tipo)).not.toContain('canal_movido');
    });

    it('CA-9: auditoria registra quem moveu e a posição como aparece na lista (com buracos de remoções antigas)', async () => {
      const { dono, afk, sala1 } = await tresSalas();
      // Buraco: posições 1, 3, 4 depois de remover a Sala 1 e criar outra no fim.
      await pedir(dono.s, 'canal:remover', { id: sala1.id });
      const ultima = (await pedir(dono.s, 'canal:criar', { tipo: 'voz', nome: 'Fim' })).valor as CanalDto;
      expect(ultima.posicao).toBe(4);
      await pedir(dono.s, 'canal:mover', { id: afk.id, posicao: 2 });
      const [registro] = listarAuditoria(app!.banco, { canal: afk.id }).registros;
      expect([registro!.tipo, registro!.ator?.nome, registro!.canal?.nome, registro!.detalhes]).toEqual([
        'canal_movido',
        'dono',
        'AFK',
        { tipoCanal: 'voz', posicaoAnterior: 1, posicaoNova: 2 },
      ]);
    });
  });
});
