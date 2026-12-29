import type { FastifyInstance, FastifyRequest } from 'fastify';
import {
  ENVIO_SISTEMA_MAX,
  ENVIO_VERSAO_MAX,
  validarMensagemEnvio,
  validarNomeSom,
  validarTextoEnvio,
  type EnvioAdminDto,
  type EnvioDto,
  type MeusEnviosDto,
  type RaridadeAudio,
} from '@tofalando/shared';
import type { Banco } from '../db/banco.js';
import type { Config } from '../config.js';
import { ErroHttp } from '../erros.js';
import { exigirPrincipal, exigirSessao } from '../auth/sessao-http.js';
import { criarLimitador } from '../auth/limitador.js';
import { donosDaInstalacao } from '../dominio/comunidades.js';
import type { Armazem } from '../arquivos/armazem.js';
import type { TempoReal } from '../realtime/tempo-real.js';
import { registrarAuditoria } from '../dominio/auditoria.js';
import { conferirAudio } from '../dominio/sons.js';
import { conferirVagaAudio, decidir, enviar, enviarAudio, enviosDe, enviosParaAdmin, marcarVisto, melhoriasHoje } from '../dominio/envios.js';
import { lerFormulario } from './sons.js';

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
  properties: { decisao: { type: 'string', enum: ['aprovar', 'negar'] }, mensagem: { type: 'string' }, raridade: { type: 'string', enum: ['comum', 'raro', 'epico', 'lendario'] } },
} as const;
const consultaAdmin = {
  type: 'object',
  additionalProperties: false,
  properties: { antes: { type: 'integer', minimum: 1 }, limite: { type: 'integer', minimum: 1, maximum: 100 } },
} as const;

/** relatar-bugs-e-melhorias: envios da conta (valem em qualquer servidor) e a decisão do dono da instalação. */
export function registrarRotasEnvios(app: FastifyInstance, banco: Banco, config: Config, armazem: Armazem, tempoReal: TempoReal): void {
  const daConta = exigirSessao(banco, { daConta: true });
  const ehDono = (usuarioId: number) => donosDaInstalacao(banco, config.donos).includes(usuarioId);
  if (config.donos.length > donosDaInstalacao(banco, config.donos).length) app.log.warn('DONOS tem nome de usuário sem conta neste servidor: confira a configuração');
  /** Só os donos decidem; os outros administradores mandam envios como qualquer membro. */
  const exigirDono = async (req: FastifyRequest): Promise<void> => {
    if (!ehDono(req.usuarioId!)) throw new ErroHttp(403, 'sem_permissao', 'Só o dono do servidor principal pode fazer isso.');
  };
  const soDono = [exigirSessao(banco), exigirPrincipal(), exigirDono];
  const limiteEnvios = criarLimitador(10, 60_000);
  const cfg = config.envios;

  function conferirRitmo(usuarioId: number) {
    // Quem decide não manda: seria confirmar o próprio bug.
    if (ehDono(usuarioId)) throw new ErroHttp(403, 'sem_permissao', 'Você é quem decide os envios, então não manda os seus.');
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
    if (envio.situacao === 'pendente') tempoReal.avisarEnviosPendentes();
    reply.code(201);
    return envio;
  });

  // RN-11: o áudio sugerido fica fora da loja; a URL só vai para o autor e para o administrador.
  app.post('/api/envios/audio', { preHandler: daConta }, async (req, reply): Promise<EnvioDto> => {
    const usuarioId = req.usuarioId!;
    conferirRitmo(usuarioId);
    conferirVagaAudio(banco, usuarioId, cfg);
    const { campos, dados } = await lerFormulario(req);
    const nome = validarNomeSom(campos.nome ?? '');
    if (!nome.ok) throw new ErroHttp(400, 'dados_invalidos', nome.erro);
    if (!dados) throw new ErroHttp(400, 'dados_invalidos', 'Envie o arquivo de áudio.');
    const { ext, duracaoMs } = await conferirAudio(dados);
    const arquivo = armazem.gravar(dados, ext);
    let envio: EnvioDto;
    try {
      envio = enviarAudio(banco, usuarioId, { nome: nome.valor, arquivo, duracaoMs }, cfg);
    } catch (erro) {
      armazem.apagar(arquivo);
      throw erro;
    }
    req.log.info({ usuarioId, envioId: envio.id, tipo: 'audio' }, 'envio recebido');
    tempoReal.avisarEnviosPendentes();
    reply.code(201);
    return envio;
  });

  app.post('/api/envios/:id/visto', { preHandler: daConta, schema: { params: paramId } }, async (req, reply) => {
    marcarVisto(banco, req.usuarioId!, (req.params as { id: number }).id);
    reply.code(204);
  });

  app.get('/api/admin/envios', { preHandler: soDono, schema: { querystring: consultaAdmin } }, async (req): Promise<EnvioAdminDto[]> =>
    enviosParaAdmin(banco, req.query as { antes?: number; limite?: number }),
  );

  app.post('/api/admin/envios/:id/decidir', { preHandler: soDono, schema: { params: paramId, body: corpoDecisao } }, async (req): Promise<EnvioAdminDto> => {
    const { id } = req.params as { id: number };
    const corpo = req.body as { decisao: 'aprovar' | 'negar'; mensagem?: string; raridade?: RaridadeAudio };
    const mensagem = validarMensagemEnvio(corpo.mensagem ?? '');
    if (!mensagem.ok) throw new ErroHttp(400, 'dados_invalidos', mensagem.erro);
    const { envio, apagar } = banco.transaction(() => {
      const r = decidir(banco, id, req.usuarioId!, { aprovar: corpo.decisao === 'aprovar', mensagem: mensagem.valor, raridade: corpo.raridade }, cfg);
      registrarAuditoria(banco, {
        tipo: corpo.decisao === 'aprovar' ? 'envio_aprovado' : 'envio_negado',
        atorId: req.usuarioId!,
        alvoUsuarioId: r.envio.autor.id,
        detalhes: {
          envio: r.envio.tipo,
          ...(r.envio.pontos > 0 ? { pontos: r.envio.pontos } : {}),
          ...(r.envio.tipo === 'audio' ? { audio: r.envio.texto, ...(corpo.decisao === 'aprovar' ? { raridade: corpo.raridade! } : {}) } : {}),
        },
      });
      return r;
    })();
    if (apagar) armazem.apagar(apagar);
    req.log.info({ adminId: req.usuarioId!, envioId: id, tipo: envio.tipo, situacao: envio.situacao, pontos: envio.pontos }, 'envio decidido');
    if (envio.pontos > 0) tempoReal.avisarLoja(envio.autor.id);
    if (envio.tipo === 'audio' && envio.situacao === 'aprovado') tempoReal.avisarAudiosLoja();
    tempoReal.avisarEnvioDecidido(envio.autor.id, id);
    tempoReal.avisarEnviosPendentes();
    return envio;
  });
}
