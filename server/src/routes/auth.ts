import type { FastifyInstance, FastifyRequest } from 'fastify';
import { validarSenha, validarUsuario, type CadastroRequest, type LoginRequest, type RedefinirSenhaRequest, type ResumoNaoLidas, type SessaoResponse, type UsuarioDto } from '@tofalando/shared';
import type { Banco } from '../db/banco.js';
import type { Config } from '../config.js';
import { ErroHttp } from '../erros.js';
import { conferirSenha, gerarHashSenha } from '../auth/senha.js';
import { criarLimitador, type Limitador } from '../auth/limitador.js';
import { exigirSessao } from '../auth/sessao-http.js';
import { buscarNa, buscarPorLogin, cadastrarUsuario, conferirConvite, paraDto } from '../dominio/usuarios.js';
import { salaComunidade } from '../realtime/salas.js';
import { criarSessao, revogarSessao, revogarSessoesDoUsuario } from '../dominio/sessoes.js';
import { naoLidasDaComunidade } from '../dominio/leituras.js';
import { usarRedefinicao } from '../dominio/redefinicoes.js';
import { hashToken } from '../auth/tokens.js';
import type { TempoReal } from '../realtime/tempo-real.js';
import { registrarAuditoria } from '../dominio/auditoria.js';
import { conferirSegundoFator, temDoisFatores } from '../dominio/dois-fatores.js';

const texto = { type: 'string', maxLength: 512 } as const;
const corpoCadastro = {
  type: 'object',
  required: ['convite', 'usuario', 'senha'],
  properties: { convite: texto, usuario: texto, senha: texto, aparelho: { type: 'string', maxLength: 80 } },
} as const;
const corpoLogin = {
  type: 'object',
  required: ['usuario', 'senha'],
  properties: { usuario: texto, senha: texto, codigo: { type: 'string', maxLength: 32 }, aparelho: { type: 'string', maxLength: 80 } },
} as const;

const corpoRedefinir = {
  type: 'object',
  required: ['usuario', 'codigo', 'senha'],
  properties: { usuario: texto, codigo: texto, senha: texto },
} as const;

/** Hash fixo para gastar o mesmo tempo quando o login não existe (não revela quais usuários existem). */
let hashFicticio: Promise<string> | undefined;

export function registrarRotasAuth(app: FastifyInstance, banco: Banco, config: Config, tempoReal: TempoReal): void {
  const limiteCadastro = criarLimitador(config.tentativasPorMinuto, 60_000);
  const limiteLogin = criarLimitador(config.tentativasPorMinuto, 60_000);
  const limiteRedefinir = criarLimitador(config.tentativasPorMinuto, 60_000);
  const limitar = (limitador: Limitador, req: FastifyRequest) => {
    if (!limitador.permitir(req.ip)) throw new ErroHttp(429, 'muitas_tentativas', 'Muitas tentativas. Aguarde um minuto.');
  };

  app.post('/api/auth/cadastro', { schema: { body: corpoCadastro } }, async (req, reply): Promise<SessaoResponse> => {
    limitar(limiteCadastro, req);
    const corpo = req.body as CadastroRequest;
    // Convite primeiro: sem ele não há validação nem hash (CA-2 e custo do scrypt).
    conferirConvite(banco, corpo.convite, req.comunidadeId);
    const usuario = validarUsuario(corpo.usuario);
    if (!usuario.ok) throw new ErroHttp(400, 'dados_invalidos', usuario.erro);
    const senha = validarSenha(corpo.senha);
    if (!senha.ok) throw new ErroHttp(400, 'dados_invalidos', senha.erro);
    const senhaHash = await gerarHashSenha(senha.valor);
    const criada = cadastrarUsuario(banco, { convite: corpo.convite, comunidadeId: req.comunidadeId, usuario: usuario.valor, senhaHash, limiteContas: config.limiteContas });
    const linha = buscarNa(banco, criada.id, req.comunidadeId) ?? criada;
    const token = criarSessao(banco, linha.id, Date.now(), corpo.aparelho);
    // Só depois de a conta (e o registro conta_criada, na mesma transação) estar gravada; só o servidor do convite vê.
    tempoReal.io.to(salaComunidade(req.comunidadeId)).emit('usuario:criado', paraDto(linha));
    reply.code(201);
    return { token, usuario: paraDto(linha) };
  });

  app.post('/api/auth/login', { schema: { body: corpoLogin } }, async (req): Promise<SessaoResponse> => {
    limitar(limiteLogin, req);
    const corpo = req.body as LoginRequest;
    const linha = buscarPorLogin(banco, corpo.usuario);
    hashFicticio ??= gerarHashSenha('senha-que-nao-existe');
    const confere = await conferirSenha(corpo.senha, linha?.senha_hash ?? (await hashFicticio));
    if (!linha || !confere) throw new ErroHttp(401, 'credenciais_invalidas', 'Usuário ou senha incorretos.');
    // Autenticação em dois fatores: só no login (a sessão salva continua entrando direto).
    if (temDoisFatores(banco, linha.id)) {
      if (!corpo.codigo?.trim()) throw new ErroHttp(401, 'codigo_2fa_necessario', 'Digite o código do app de autenticação.');
      if (!conferirSegundoFator(banco, linha.id, corpo.codigo)) throw new ErroHttp(401, 'codigo_2fa_invalido', 'Código incorreto. Use o código atual do app ou um código de recuperação.');
    }
    const token = banco.transaction(() => {
      const novo = criarSessao(banco, linha.id, Date.now(), corpo.aparelho);
      registrarAuditoria(banco, { tipo: 'login', atorId: linha.id });
      return novo;
    })();
    return { token, usuario: paraDto(linha) };
  });

  // Backlog v2, item 3: troca a senha com o código que o administrador gerou; encerra as sessões da conta.
  app.post('/api/auth/redefinir', { schema: { body: corpoRedefinir } }, async (req, reply) => {
    limitar(limiteRedefinir, req);
    const corpo = req.body as RedefinirSenhaRequest;
    const senha = validarSenha(corpo.senha);
    if (!senha.ok) throw new ErroHttp(400, 'dados_invalidos', senha.erro);
    const hash = await gerarHashSenha(senha.valor);
    const id = banco.transaction(() => {
      const linha = buscarPorLogin(banco, corpo.usuario);
      if (!linha || !usarRedefinicao(banco, linha.id, corpo.codigo)) return undefined;
      banco.prepare('UPDATE usuarios SET senha_hash = ? WHERE id = ?').run(hash, linha.id);
      revogarSessoesDoUsuario(banco, linha.id);
      registrarAuditoria(banco, { tipo: 'senha_redefinida', atorId: linha.id, alvoUsuarioId: linha.id });
      return linha.id;
    })();
    // A mesma resposta para usuário inexistente e código errado (não revela quais contas existem).
    if (id === undefined) throw new ErroHttp(400, 'codigo_invalido', 'Usuário ou código de redefinição incorretos (ou o código expirou).');
    tempoReal.revogarUsuario(id, 'sessao_invalida');
    reply.code(204);
  });

  app.post('/api/auth/sair', { preHandler: exigirSessao(banco) }, async (req, reply) => {
    revogarSessao(banco, req.tokenSessao!);
    registrarAuditoria(banco, { tipo: 'saiu', atorId: req.usuarioId! });
    tempoReal.revogarToken(hashToken(req.tokenSessao!), 'saiu');
    reply.code(204);
  });

  app.get('/api/eu', { preHandler: exigirSessao(banco) }, async (req): Promise<UsuarioDto> => {
    const linha = buscarNa(banco, req.usuarioId!, req.comunidadeId);
    if (!linha) throw new ErroHttp(401, 'nao_autenticado', 'Sessão inválida ou encerrada. Entre de novo.');
    return paraDto(linha);
  });

  // Backlog v2: o app consulta os servidores que não estão abertos para mostrar o número no ícone de cada um.
  app.get('/api/nao-lidas', { preHandler: exigirSessao(banco) }, async (req): Promise<ResumoNaoLidas> => {
    const total = Object.values(naoLidasDaComunidade(banco, req.usuarioId!, req.comunidadeId)).reduce((soma, n) => soma + n, 0);
    return { total };
  });
}
