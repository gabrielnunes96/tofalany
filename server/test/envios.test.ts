import { afterEach, describe, expect, it } from 'vitest';
import { lerConfig } from '../src/config.js';
import type { FastifyInstance } from 'fastify';
import type { EnvioAdminDto, EnvioDto, MeusEnviosDto, MovimentoDto } from '@tofalando/shared';
import { listarAuditoria } from '../src/dominio/auditoria.js';
import { enviar } from '../src/dominio/envios.js';
import { appTeste, cadastrar, configTeste } from './apoio.js';

/** relatar-bugs-e-melhorias, T1: bugs e melhorias, decisão do administrador, recompensas e limites. */
let app: FastifyInstance | undefined;
afterEach(async () => {
  await app?.close();
  app = undefined;
});

type Conta = { token: string; usuario: { id: number } };
const BUG = 'O botão de mutar não volta.';

async function preparar(extra: Record<string, string> = {}) {
  app = await appTeste(extra);
  const dono = (await cadastrar(app, 'dono')).json() as Conta;
  const ana = (await cadastrar(app, 'ana')).json() as Conta;
  const beto = (await cadastrar(app, 'beto')).json() as Conta;
  const pedir = (c: Conta, method: 'GET' | 'POST' | 'DELETE', url: string, payload?: object) =>
    app!.inject({ method, url, headers: { authorization: `Bearer ${c.token}` }, ...(payload ? { payload } : {}) });
  const relatar = (c: Conta, tipo: string, texto = BUG) => pedir(c, 'POST', '/api/envios', { tipo, texto });
  const decidir = (c: Conta, id: number, corpo: object) => pedir(c, 'POST', `/api/admin/envios/${id}/decidir`, corpo);
  const saldo = async (c: Conta) => ((await pedir(c, 'GET', '/api/loja')).json() as { estado: { saldo: number } }).estado.saldo;
  const extrato = async (c: Conta) => ((await pedir(c, 'GET', '/api/loja/extrato')).json() as { movimentos: MovimentoDto[] }).movimentos;
  const meus = async (c: Conta) => (await pedir(c, 'GET', '/api/envios')).json() as MeusEnviosDto;
  return { dono, ana, beto, pedir, relatar, decidir, saldo, extrato, meus };
}

describe('envios: bugs e melhorias', () => {
  it('CA-1/CA-11: o bug fica em análise, sem pontos, e só o autor o vê na lista dele', async () => {
    const { ana, beto, pedir, saldo, meus } = await preparar();
    const r = await pedir(ana, 'POST', '/api/envios', { tipo: 'bug', texto: `  ${BUG}\r\nSempre.  `, versaoApp: '0.25.0', sistema: 'Linux' });
    expect(r.statusCode).toBe(201);
    expect(r.json()).toMatchObject({ tipo: 'bug', texto: `${BUG}\nSempre.`, situacao: 'pendente', pontos: 0, mensagem: null });
    expect(await saldo(ana)).toBe(0);
    expect((await meus(ana)).envios).toHaveLength(1);
    expect((await meus(beto)).envios).toEqual([]);
  });

  it('CA-2: texto fora de 10 a 2.000 caracteres e tipo desconhecido são recusados', async () => {
    const { ana, relatar, meus } = await preparar();
    for (const [n, status] of [[9, 400], [10, 201], [2000, 201], [2001, 400]] as const) expect((await relatar(ana, 'bug', 'a'.repeat(n))).statusCode).toBe(status);
    expect((await relatar(ana, 'bug', `${' '.repeat(20)}curto`)).statusCode).toBe(400);
    expect((await relatar(ana, 'audio')).statusCode).toBe(400);
    expect((await meus(ana)).envios).toHaveLength(2);
  });

  it('CA-3/CA-4: confirmar paga uma vez, com extrato e auditoria; decidir de novo é recusado', async () => {
    const { dono, ana, relatar, decidir, saldo, extrato, meus } = await preparar();
    const { id } = (await relatar(ana, 'bug')).json() as EnvioDto;
    const ok = await decidir(dono, id, { decisao: 'aprovar', mensagem: ' Boa! ' });
    expect(ok.json()).toMatchObject({ situacao: 'aprovado', pontos: 800, mensagem: 'Boa!', autor: { id: ana.usuario.id } });
    for (const decisao of ['aprovar', 'negar']) {
      const r = await decidir(dono, id, { decisao });
      expect(r.statusCode).toBe(409);
      expect(r.json()).toMatchObject({ erro: 'ja_decidido' });
    }
    expect(await saldo(ana)).toBe(800);
    expect(await extrato(ana)).toEqual([expect.objectContaining({ tipo: 'ganho', item: 'recompensa:bug', valor: 800 })]);
    expect((await meus(ana)).envios[0]).toMatchObject({ situacao: 'aprovado', pontos: 800 });
    const registro = listarAuditoria(app!.banco).registros.find((x) => x.tipo === 'envio_aprovado');
    expect(registro).toMatchObject({ alvo: { id: ana.usuario.id }, detalhes: { envio: 'bug', pontos: 800 } });
  });

  it('CA-5: negar guarda a mensagem e não paga; mensagem acima de 500 é recusada sem decidir', async () => {
    const { dono, ana, relatar, decidir, saldo, extrato } = await preparar();
    const { id } = (await relatar(ana, 'bug')).json() as EnvioDto;
    expect((await decidir(dono, id, { decisao: 'negar', mensagem: 'x'.repeat(501) })).statusCode).toBe(400);
    expect((await decidir(dono, id, { decisao: 'negar', mensagem: 'Não é bug.' })).json()).toMatchObject({ situacao: 'negado', pontos: 0, mensagem: 'Não é bug.' });
    expect(await saldo(ana)).toBe(0);
    expect(await extrato(ana)).toEqual([]);
    expect((await decidir(dono, 999, { decisao: 'negar' })).statusCode).toBe(404);
  });

  it('CA-7/CA-8: a melhoria paga na hora, não se decide, e a quarta do dia é recusada', async () => {
    const { dono, ana, relatar, decidir, saldo, extrato, meus } = await preparar();
    const primeira = (await relatar(ana, 'melhoria')).json() as EnvioDto;
    expect(primeira).toMatchObject({ situacao: 'recebido', pontos: 50 });
    expect(await saldo(ana)).toBe(50);
    expect((await decidir(dono, primeira.id, { decisao: 'aprovar' })).statusCode).toBe(409);
    await relatar(ana, 'melhoria');
    await relatar(ana, 'melhoria');
    const quarta = await relatar(ana, 'melhoria');
    expect(quarta.statusCode).toBe(409);
    expect(quarta.json()).toMatchObject({ erro: 'limite_diario' });
    expect(await saldo(ana)).toBe(150);
    expect((await extrato(ana)).map((m) => m.item)).toEqual(Array(3).fill('recompensa:melhoria'));
    expect(await meus(ana)).toMatchObject({ melhoriasHoje: 3, recompensas: { bug: 800, melhoria: 50 }, limites: { melhoriasDia: 3, bugsEmAnalise: 5, audiosPendentes: 2 } });
    // O limite de melhorias não segura os bugs.
    expect((await relatar(ana, 'bug')).statusCode).toBe(201);
  });

  it('CA-8: o limite de melhorias zera à meia-noite de Brasília', async () => {
    const { ana } = await preparar();
    const cfg = configTeste().envios;
    const mandar = (iso: string) => enviar(app!.banco, ana.usuario.id, { tipo: 'melhoria', texto: BUG, versaoApp: null, sistema: null }, cfg, Date.parse(iso));
    for (let i = 0; i < 3; i++) mandar('2026-12-30T02:59:00Z');
    expect(() => mandar('2026-12-30T02:59:59Z')).toThrow();
    expect(mandar('2026-12-30T03:00:00Z').pontos).toBe(50);
  });

  it('CA-12: com 5 bugs em análise o sexto é recusado; uma decisão libera a vaga', async () => {
    const { dono, ana, beto, relatar, decidir } = await preparar();
    const ids: number[] = [];
    for (let i = 0; i < 5; i++) ids.push(((await relatar(ana, 'bug')).json() as EnvioDto).id);
    const sexto = await relatar(ana, 'bug');
    expect(sexto.statusCode).toBe(409);
    expect(sexto.json()).toMatchObject({ erro: 'limite_pendentes' });
    expect((await relatar(beto, 'bug')).statusCode).toBe(201);
    await decidir(dono, ids[0]!, { decisao: 'negar' });
    expect((await relatar(ana, 'bug')).statusCode).toBe(201);
  });

  it('CA-9: membro e administrador só de outro servidor não listam nem decidem', async () => {
    const { dono, ana, pedir, relatar, decidir, saldo } = await preparar();
    const { id } = (await relatar(ana, 'bug')).json() as EnvioDto;
    await pedir(dono, 'POST', '/api/comunidades', { nome: 'Família' });
    app!.banco.prepare("INSERT INTO membros (comunidade_id, usuario_id, cargo, entrou_em) VALUES (2, ?, 'admin', 0)").run(ana.usuario.id);
    for (const base of ['', '/c/2']) {
      expect((await pedir(ana, 'GET', `${base}/api/admin/envios`)).statusCode).toBe(403);
      expect((await pedir(ana, 'POST', `${base}/api/admin/envios/${id}/decidir`, { decisao: 'aprovar' })).statusCode).toBe(403);
    }
    expect(await saldo(ana)).toBe(0);
    expect((await decidir(dono, id, { decisao: 'aprovar' })).statusCode).toBe(200);
    expect((await app!.inject({ method: 'GET', url: '/api/envios' })).statusCode).toBe(401);
  });

  it('só o dono decide: outro administrador do principal manda envios, mas não lista nem decide; o dono não manda', async () => {
    const { dono, ana, pedir, relatar, decidir, saldo } = await preparar();
    expect((await pedir(dono, 'PATCH' as 'POST', `/api/admin/usuarios/${ana.usuario.id}/cargo`, { cargo: 'admin' })).statusCode).toBe(200);
    const r = await relatar(ana, 'bug');
    expect(r.statusCode).toBe(201);
    const { id } = r.json() as EnvioDto;
    expect((await relatar(ana, 'melhoria')).statusCode).toBe(201);
    expect((await pedir(ana, 'GET', '/api/admin/envios')).statusCode).toBe(403);
    expect((await decidir(ana, id, { decisao: 'aprovar' })).statusCode).toBe(403);
    for (const tipo of ['bug', 'melhoria']) expect((await relatar(dono, tipo)).statusCode).toBe(403);
    expect((await decidir(dono, id, { decisao: 'aprovar' })).statusCode).toBe(200);
    expect(await saldo(ana)).toBe(850);
  });

  it('DONOS: vale a lista do servidor (mais de um, sem diferenciar maiúsculas), com qualquer cargo; quem ficou fora manda', async () => {
    const { dono, ana, beto, pedir, relatar, decidir } = await preparar({ DONOS: 'Ana, beto' });
    const ids: number[] = [];
    for (let i = 0; i < 2; i++) ids.push(((await relatar(dono, 'bug')).json() as EnvioDto).id);
    expect((await decidir(dono, ids[0]!, { decisao: 'aprovar' })).statusCode).toBe(403);
    expect((await relatar(ana, 'bug')).statusCode).toBe(403);
    expect((await pedir(ana, 'GET', '/api/admin/envios')).statusCode).toBe(200);
    expect((await decidir(ana, ids[0]!, { decisao: 'aprovar' })).statusCode).toBe(200);
    expect((await decidir(beto, ids[1]!, { decisao: 'negar' })).statusCode).toBe(200);
  });

  it('DONOS com nome sem conta não passa a decisão a outra pessoa; nome inválido impede a subida', async () => {
    const { dono, ana, relatar, decidir } = await preparar({ DONOS: 'ninguem' });
    const { id } = (await relatar(ana, 'bug')).json() as EnvioDto;
    expect((await decidir(dono, id, { decisao: 'aprovar' })).statusCode).toBe(403);
    expect(() => lerConfig({ DONOS: 'joão' })).toThrow(/DONOS/);
  });

  it('RF-3: o administrador vê os pendentes primeiro, com autor, versão e sistema, e pagina os outros', async () => {
    const { dono, ana, pedir, relatar } = await preparar();
    const velho = (await pedir(ana, 'POST', '/api/envios', { tipo: 'bug', texto: BUG, versaoApp: '0.25.0', sistema: 'Linux' })).json() as EnvioDto;
    const m1 = (await relatar(ana, 'melhoria')).json() as EnvioDto;
    const m2 = (await relatar(ana, 'melhoria')).json() as EnvioDto;
    const novo = (await relatar(ana, 'bug')).json() as EnvioDto;
    const lista = (await pedir(dono, 'GET', '/api/admin/envios?limite=1')).json() as EnvioAdminDto[];
    expect(lista.map((e) => e.id)).toEqual([velho.id, novo.id, m2.id]);
    expect(lista[0]).toMatchObject({ autor: { id: ana.usuario.id, nome: 'ana' }, versaoApp: '0.25.0', sistema: 'Linux' });
    expect(((await pedir(dono, 'GET', `/api/admin/envios?antes=${m2.id}`)).json() as EnvioAdminDto[]).map((e) => e.id)).toEqual([m1.id]);
  });

  it('RN-6: só o autor marca o aviso como visto, e só depois da decisão', async () => {
    const { dono, ana, beto, pedir, relatar, decidir } = await preparar();
    const { id } = (await relatar(ana, 'bug')).json() as EnvioDto;
    expect((await pedir(ana, 'POST', `/api/envios/${id}/visto`)).statusCode).toBe(404);
    await decidir(dono, id, { decisao: 'negar' });
    expect((await pedir(beto, 'POST', `/api/envios/${id}/visto`)).statusCode).toBe(404);
    expect((await pedir(ana, 'POST', `/api/envios/${id}/visto`)).statusCode).toBe(204);
    expect((await pedir(ana, 'POST', `/api/envios/${id}/visto`)).statusCode).toBe(204);
  });

  it('CA-10: recompensas e limites seguem a configuração; valor inválido impede o servidor de subir', async () => {
    const { dono, ana, relatar, decidir, saldo } = await preparar({ RECOMPENSA_BUG: '10', RECOMPENSA_MELHORIA: '7', LIMITE_DIA_MELHORIAS: '1', LIMITE_BUGS_EM_ANALISE: '1' });
    const { id } = (await relatar(ana, 'bug')).json() as EnvioDto;
    expect((await relatar(ana, 'bug')).statusCode).toBe(409);
    expect((await relatar(ana, 'melhoria')).statusCode).toBe(201);
    expect((await relatar(ana, 'melhoria')).statusCode).toBe(409);
    await decidir(dono, id, { decisao: 'aprovar' });
    expect(await saldo(ana)).toBe(17);
    expect(() => configTeste({ RECOMPENSA_BUG: '-1' })).toThrow(/RECOMPENSA_BUG/);
    expect(() => configTeste({ LIMITE_DIA_MELHORIAS: '0' })).toThrow(/LIMITE_DIA_MELHORIAS/);
  });

  it('muitos envios seguidos são segurados; remover a conta apaga os envios dela', async () => {
    const { dono, ana, pedir, relatar } = await preparar({ LIMITE_BUGS_EM_ANALISE: '100' });
    for (let i = 0; i < 10; i++) expect((await relatar(ana, 'bug')).statusCode).toBe(201);
    expect((await relatar(ana, 'bug')).statusCode).toBe(429);
    expect((await pedir(dono, 'DELETE', `/api/admin/usuarios/${ana.usuario.id}`)).statusCode).toBe(204);
    expect((await pedir(dono, 'GET', '/api/admin/envios')).json()).toEqual([]);
  });
});
