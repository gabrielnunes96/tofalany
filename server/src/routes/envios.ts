import type { FastifyInstance } from 'fastify';
import {
  ENVIO_SISTEMA_MAX,
  ENVIO_VERSAO_MAX,
  validarMensagemEnvio,
  validarTextoEnvio,
  type EnvioAdminDto,
  type EnvioDto,
  type MeusEnviosDto,
} from '@tofalando/shared';
import type { Banco } from '../db/banco.js';
import type { Config } from '../config.js';
import { ErroHttp } from '../erros.js';
import { exigirAdmin, exigirPrincipal, exigirSessao } from '../auth/sessao-http.js';
import { criarLimitador } from '../auth/limitador.js';
import type { TempoReal } from '../realtime/tempo-real.js';
import { registrarAuditoria } from '../dominio/auditoria.js';
import { decidir, enviar, enviosDe, enviosParaAdmin, marcarVisto, melhoriasHoje } from '../dominio/envios.js';

const paramId = { type: 'object', required: ['id'], properties: { id: { type: 'integer', minimum: 1 } } } as const;
const corpoEnvio = {
  type: 'object',
  required: ['tipo', 'texto'],
  additionalProperties: false,
  properties: {
    tipo: { type: 'string', enum: ['bug', 'melhoria'] },
    texto: { type: 'string' },
    versaoApp: { type: 'string', maxLength: ENVIO_VERSAO_MAX },
    sistema: { type: 'string', maxLength: ENVIO_SISTEMA_MAX },
  },
} as const;
const corpoDecisao = {
  type: 'object',
  required: ['decisao'],
  additionalProperties: false,
  properties: { decisao: { type: 'string', enum: ['aprovar', 'negar'] }, mensagem: { type: 'string' } },
} as const;
const consultaAdmin = {
  type: 'object',
  additionalProperties: false,
  properties: { antes: { type: 'integer', minimum: 1 }, limite: { type: 'integer', minimum: 1, maximum: 100 } },
} as const;

/** relatar-bugs-e-melhorias: envios da conta (valem em qualquer servidor) e a decisão do administrador da instalação. */
export function registrarRotasEnvios(app: FastifyInstance, banco: Banco, config: Config, tempoReal: TempoReal): void {
  const daConta = exigirSessao(banco, { daConta: true });
  const soAdminDaInstalacao = [exigirSessao(banco), exigirAdmin(banco), exigirPrincipal()];
  const limiteEnvios = criarLimitador(10, 60_000);
  const cfg = config.envios;

  function conferirRitmo(usuarioId: number) {
    if (!limiteEnvios.permitir(String(usuarioId))) throw new ErroHttp(429, 'muitas_tentativas', 'Calma: muitos envios seguidos.');
  }

  app.get('/api/envios', { preHandler: daConta }, async (req): Promise<MeusEnviosDto> => ({
    envios: enviosDe(banco, req.usuarioId!),
    recompensas: { bug: cfg.recompensaBug, melhoria: cfg.recompensaMelhoria },
    limites: { melhoriasDia: cfg.limiteDiaMelhorias, bugsEmAnalise: cfg.limiteBugsEmAnalise, audiosPendentes: cfg.limiteAudiosPendentes },
    melhoriasHoje: melhoriasHoje(banco, req.usuarioId!),
  }));

  app.post('/api/envios', { preHandler: daConta, schema: { body: corpoEnvio } }, async (req, reply): Promise<EnvioDto> => {
    const corpo = req.body as { tipo: 'bug' | 'melhoria'; texto: string; versaoApp?: string; sistema?: string };
    const texto = validarTextoEnvio(corpo.texto);
    if (!texto.ok) throw new ErroHttp(400, 'dados_invalidos', texto.erro);
    conferirRitmo(req.usuarioId!);
    const envio = enviar(banco, req.usuarioId!, { tipo: corpo.tipo, texto: texto.valor, versaoApp: corpo.versaoApp?.trim() || null, sistema: corpo.sistema?.trim() || null }, cfg);
    req.log.info({ usuarioId: req.usuarioId!, envioId: envio.id, tipo: envio.tipo, pontos: envio.pontos }, 'envio recebido');
    if (envio.pontos > 0) tempoReal.avisarLoja(req.usuarioId!);
    reply.code(201);
    return envio;
  });

  app.post('/api/envios/:id/visto', { preHandler: daConta, schema: { params: paramId } }, async (req, reply) => {
    marcarVisto(banco, req.usuarioId!, (req.params as { id: number }).id);
    reply.code(204);
  });

  app.get('/api/admin/envios', { preHandler: soAdminDaInstalacao, schema: { querystring: consultaAdmin } }, async (req): Promise<EnvioAdminDto[]> =>
    enviosParaAdmin(banco, req.query as { antes?: number; limite?: number }),
  );

  app.post('/api/admin/envios/:id/decidir', { preHandler: soAdminDaInstalacao, schema: { params: paramId, body: corpoDecisao } }, async (req): Promise<EnvioAdminDto> => {
    const { id } = req.params as { id: number };
    const corpo = req.body as { decisao: 'aprovar' | 'negar'; mensagem?: string };
    const mensagem = validarMensagemEnvio(corpo.mensagem ?? '');
    if (!mensagem.ok) throw new ErroHttp(400, 'dados_invalidos', mensagem.erro);
    const { envio } = banco.transaction(() => {
      const r = decidir(banco, id, req.usuarioId!, { aprovar: corpo.decisao === 'aprovar', mensagem: mensagem.valor }, cfg);
      registrarAuditoria(banco, {
        tipo: corpo.decisao === 'aprovar' ? 'envio_aprovado' : 'envio_negado',
        atorId: req.usuarioId!,
        alvoUsuarioId: r.envio.autor.id,
        detalhes: { envio: r.envio.tipo, ...(r.envio.pontos > 0 ? { pontos: r.envio.pontos } : {}) },
      });
      return r;
    })();
    req.log.info({ adminId: req.usuarioId!, envioId: id, tipo: envio.tipo, situacao: envio.situacao, pontos: envio.pontos }, 'envio decidido');
    if (envio.pontos > 0) tempoReal.avisarLoja(envio.autor.id);
    return envio;
  });
}
