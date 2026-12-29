import { listarFuncoes } from '../dominio/funcoes.js';
import { compradoresGrupo, creditarVoz, estadoLoja } from '../dominio/loja.js';
import { criarPontos } from './pontos.js';
import type { FastifyInstance } from 'fastify';
import { Server, type Socket } from 'socket.io';
import {
  ERRO_HANDSHAKE_NAO_AUTENTICADO,
  PING_INTERVALO_MS,
  PING_TOLERANCIA_MS,
  type EventosCliente,
  type EventosServidor,
  type MotivoRevogacao,
  type OlaPayload,
  ESCOLHAS_STATUS,
  type EscolhaStatus,
  type StatusPessoa,
  type StatusVisivel,
  COMUNIDADE_PRINCIPAL,
  caminhoComunidade,
  lerAtividade,
  type AtividadeDto,
  type MensagemDto,
  type LojaEstadoDto,
  type RegrasBonusDto,
} from '@tofalando/shared';
import type { Banco } from '../db/banco.js';
import type { Config } from '../config.js';
import { hashToken } from '../auth/tokens.js';
import { sessaoValida, usuarioDaSessao } from '../dominio/sessoes.js';
import { buscarPorId, listarMembros, paraDto } from '../dominio/usuarios.js';
import { registrarAuditoria } from '../dominio/auditoria.js';
import { audiosDaConta } from '../dominio/audios-loja.js';
import { avisosDe, totalPendentes } from '../dominio/envios.js';
import { conviteDa, donoDa, existeComunidade, idsDosMembros, membroDe, membroNaComunidade, nomeComunidade, iconeComunidade, afkDa, ehAdminDaInstalacao, ehSalaAfk } from '../dominio/comunidades.js';
import { baseDoServidor, montarLinkConvite } from '../dominio/convite.js';
import { listarCanais } from '../dominio/canais.js';
import { listarDmsNaComunidade } from '../dominio/dms.js';
import { naoLidasDaComunidade } from '../dominio/leituras.js';
import { listarSons } from '../dominio/sons.js';
import { registrarEventosCanais } from './canais.js';
import { entregarMensagemDm, registrarEventosMensagens } from './mensagens.js';
import { buscarDm } from '../dominio/dms.js';
import type { Armazem } from '../arquivos/armazem.js';
import { RoomServiceClient } from 'livekit-server-sdk';
import { salaLivekit } from '@tofalando/shared';
import { criarVoz, type RemoverDaMidia, type Voz } from './voz.js';
import { criarPush, type Push } from '../dominio/push.js';
import { criarTransporteFcm, lerContaServico } from '../dominio/fcm.js';
import { criarChamar } from './chamar.js';
import { criarSoundboard } from './soundboard.js';
import { salaComunidade } from './salas.js';
import { conhecidosDe, registrarEventosAmizades } from './amizades.js';
import { listarAmizades, saoAmigos } from '../dominio/amizades.js';
import { criarMusica } from './musica.js';
import { criarTela } from './tela.js';
import { meuCastigo } from '../dominio/moderacao.js';
import { comunidadeDoCanal } from '../dominio/canais.js';

interface DadosSocket {
  usuarioId: number;
  tokenHash: string;
  /** Endereço do servidor como esta pessoa o vê (URL_PUBLICA ou o host do handshake), com o /c/<id> do servidor. */
  baseServidor: string;
  /** Servidor (comunidade) desta conexão: o app abre uma conexão por servidor. */
  comunidadeId: number;
}

export { salaComunidade } from './salas.js';

export type SocketTofalando = Socket<EventosCliente, EventosServidor, Record<string, never>, DadosSocket>;
export type ServidorTempoReal = Server<EventosCliente, EventosServidor, Record<string, never>, DadosSocket>;

export interface TempoReal {
  io: ServidorTempoReal;
  /** Derruba as conexões de uma sessão (ex.: saiu por este servidor). */
  revogarToken(tokenHash: string, motivo: MotivoRevogacao): void;
  /** Derruba todas as conexões de um usuário (ex.: conta removida, T6). */
  revogarUsuario(usuarioId: number, motivo: MotivoRevogacao): void;
  /** Reconfere no banco as sessões conectadas; pega revogações feitas por outro processo (comando da T3). */
  conferirSessoes(): void;
  /** RF-13: presença nos canais de voz. */
  voz: Voz;
  /** R-2/RN-17: faixa de tela publicada (webhook); silencia no LiveKit se estiver fora da regra. Devolve se silenciou. */
  conferirFaixaTela(
    usuarioId: number,
    canalVozId: number,
    faixa: { sid: string; largura: number; altura: number; soAudio?: boolean },
    silenciar?: (sala: string, identidade: string, sid: string) => Promise<void>,
  ): Promise<boolean>;
  /** RN-17: o cargo de alguém mudou (transmissão acima de 720p30 de quem não é mais admin para). */
  cargoMudou(usuarioId: number, comunidadeId?: number): void;
  /** Derruba as conexões de alguém num servidor (saiu, foi tirado, expulso ou banido; com o motivo para a pessoa). */
  tirarDaComunidade(usuarioId: number, comunidadeId: number, motivo?: MotivoRevogacao, detalhe?: string | null): void;
  /** Mensagem de DM criada fora de um socket (ex.: convite pela rota): chega aos participantes como no envio normal. */
  entregarMensagemDm(mensagem: MensagemDto): void;
  /** celular: push sem conteúdo (avisos de mensagem e de chamado para quem está com o app fechado). */
  push: Push;
  /** Entrou num servidor (convite): quem já estava passa a ver o status e a atividade dela, e ela os deles. */
  entrouNaComunidade(usuarioId: number, comunidadeId: number): void;
  /** Moderação: tira a pessoa da voz deste servidor (castigo). */
  tirarDaVoz(usuarioId: number, comunidadeId: number): void;
  /** Moderação: avisa só a pessoa (nas conexões dela neste servidor) que o castigo começou ou acabou. */
  avisarCastigo(usuarioId: number, comunidadeId: number, castigo: { ate: number; motivo: string | null } | null): void;
  /** Derruba todas as conexões de um servidor (excluído). */
  fecharComunidade(comunidadeId: number): void;
  /** Pontos e loja: manda o saldo e os itens atuais para todas as conexões da conta. */
  avisarLoja(usuarioId: number): void;
  /** Estado da loja com o que vale agora (poções, bônus, jogo detectado: pocoes-e-bonus RF-6). */
  estadoLoja(usuarioId: number): LojaEstadoDto;
  /** pocoes-e-bonus (RN-18): avisa todas as conexões da vítima de quem roubou e quanto. */
  avisarRoubo(vitimaId: number, roubo: { deId: number; deNome: string; valor: number; premio?: true }): void;
  /** audios-na-loja: a lista do "Meus sons" mudou; cada conexão recebe a da sua conta. */
  avisarAudiosLoja(): void;
  /** relatar-bugs-e-melhorias (RN-6): a decisão vai para todas as conexões do autor; desconectado, recebe no próximo ola. */
  avisarEnvioDecidido(usuarioId: number, envioId: number): void;
  /** relatar-bugs-e-melhorias: o contador de pendentes, só para o administrador da instalação. */
  avisarEnviosPendentes(): void;
}

export const salaUsuario = (id: number) => `usuario:${id}`;

/**
 * Online/offline para a auditoria (RN-24): online quando a primeira conexão do usuário chega;
 * offline só se a última cair e ninguém voltar dentro da carência.
 */
export function criarPresenca(registrar: (tipo: 'online' | 'offline', usuarioId: number, motivo?: string) => void, carenciaMs: number) {
  const conexoes = new Map<number, number>();
  const pendentes = new Map<number, NodeJS.Timeout>();
  let fechando = false;
  return {
    entrou(usuarioId: number) {
      const n = (conexoes.get(usuarioId) ?? 0) + 1;
      conexoes.set(usuarioId, n);
      if (n > 1) return;
      const pendente = pendentes.get(usuarioId);
      if (pendente) {
        clearTimeout(pendente);
        pendentes.delete(usuarioId);
      } else registrar('online', usuarioId);
    },
    saiu(usuarioId: number) {
      const n = (conexoes.get(usuarioId) ?? 1) - 1;
      if (n > 0) {
        conexoes.set(usuarioId, n);
        return;
      }
      conexoes.delete(usuarioId);
      if (fechando) {
        registrar('offline', usuarioId, 'servidor_parou');
        return;
      }
      const t = setTimeout(() => {
        pendentes.delete(usuarioId);
        registrar('offline', usuarioId);
      }, carenciaMs);
      t.unref();
      pendentes.set(usuarioId, t);
    },
    /** Antes de derrubar as conexões no desligamento: quem cair agora é "servidor_parou". */
    iniciarFechamento() {
      fechando = true;
    },
    /** Ao fechar: quem já estava na carência antes do desligamento é registrado como offline agora. */
    fechar() {
      fechando = true;
      for (const [usuarioId, t] of pendentes) {
        clearTimeout(t);
        registrar('offline', usuarioId);
      }
      pendentes.clear();
    },
  };
}

export function criarTempoReal(app: FastifyInstance, banco: Banco, config: Config, armazem: Armazem): TempoReal {
  const io: ServidorTempoReal = new Server(app.server, {
    // Autenticação é pelo token no handshake, não por cookie.
    cors: { origin: true },
    serveClient: false,
    pingInterval: PING_INTERVALO_MS,
    pingTimeout: PING_TOLERANCIA_MS,
  });

  // RF-37/RN-25: status visível (online/ausente/não incomodar). Offline só depois da carência (mesma regra da
  // auditoria). Backlog v2, item 2: a escolha da pessoa vence a ociosidade; "invisível" fica fora do mapa.
  const status = new Map<number, StatusVisivel>();
  const ausentes = new Set<string>();
  const escolhas = new Map<number, EscolhaStatus>();
  /** Atividade (jogo, música) de quem está conectado e escolheu mostrar; quem fica invisível não mostra. */
  const atividades = new Map<number, AtividadeDto>();
  const atividadeVisivel = (id: number) => (escolhas.get(id) === 'invisivel' ? undefined : atividades.get(id));
  function definirAtividade(id: number, a: AtividadeDto | null) {
    const antes = JSON.stringify(atividadeVisivel(id) ?? null);
    const jogoAntes = atividades.get(id)?.jogo;
    if (a) atividades.set(id, a);
    else atividades.delete(id);
    // pocoes-e-bonus: o jogo muda o bônus (RN-2, RN-5) e o aviso de transmissão sem jogo (RN-4).
    if (atividades.get(id)?.jogo !== jogoAntes && banco.open) {
      pontos.atualizar();
      io.to(salaUsuario(id)).emit('loja:estado', estadoDe(id));
    }
    const depois = atividadeVisivel(id) ?? null;
    if (JSON.stringify(depois) !== antes) emitirAtividade(id, depois);
  }
  /**
   * Quem pode ver a atividade e o status de `id` nesta conexão (RN-2 de correcoes-atividade, RN-6 de qualidade-de-vida):
   * a própria pessoa, um membro do servidor da conexão ou um amigo. É a mesma regra do `ola`.
   */
  const podeVer = (s: SocketTofalando, id: number) =>
    s.data.usuarioId === id || !!membroDe(banco, s.data.comunidadeId, id) || saoAmigos(banco, s.data.usuarioId, id);
  function emitirAtividade(id: number, atividade: AtividadeDto | null) {
    for (const s of io.of('/').sockets.values()) if (podeVer(s, id)) s.emit('atividade:atualizada', { id, atividade });
  }
  /**
   * No máximo uma mudança de atividade a cada ATIVIDADE_INTERVALO_MS por pessoa (cada uma consulta o banco por conexão):
   * as que chegam antes ficam adiadas e vale a última.
   */
  const ATIVIDADE_INTERVALO_MS = 500;
  const ultimaAtividadeEm = new Map<number, number>();
  const atividadeAdiada = new Map<number, { atividade: AtividadeDto | null; relogio: ReturnType<typeof setTimeout> }>();
  function receberAtividade(id: number, atividade: AtividadeDto | null) {
    const adiada = atividadeAdiada.get(id);
    if (adiada) {
      adiada.atividade = atividade;
      return;
    }
    const espera = (ultimaAtividadeEm.get(id) ?? 0) + ATIVIDADE_INTERVALO_MS - Date.now();
    if (espera <= 0) {
      ultimaAtividadeEm.set(id, Date.now());
      definirAtividade(id, atividade);
      return;
    }
    const relogio = setTimeout(() => {
      const a = atividadeAdiada.get(id);
      atividadeAdiada.delete(id);
      if (!a) return;
      ultimaAtividadeEm.set(id, Date.now());
      definirAtividade(id, a.atividade);
    }, espera);
    relogio.unref?.();
    atividadeAdiada.set(id, { atividade, relogio });
  }
  function emitirStatus(id: number, novo: StatusPessoa) {
    for (const s of io.of('/').sockets.values()) if (podeVer(s, id)) s.emit('presenca:atualizada', { id, status: novo });
  }
  /**
   * Mudou quem vê quem (amizade aceita ou desfeita, entrar ou sair de um servidor): cada um recebe a atividade e o
   * status atuais do outro, ou null e offline se deixou de poder ver.
   */
  function reenviarVisibilidade(a: number, b: number) {
    for (const [de, para] of [
      [a, b],
      [b, a],
    ] as const) {
      const atividade = atividadeVisivel(de) ?? null;
      const st = status.get(de) ?? 'offline';
      for (const s of io.of('/').sockets.values()) {
        if (s.data.usuarioId !== para) continue;
        const ve = podeVer(s, de);
        s.emit('atividade:atualizada', { id: de, atividade: ve ? atividade : null });
        s.emit('presenca:atualizada', { id: de, status: ve ? st : 'offline' });
      }
    }
  }
  function recalcularStatus(usuarioId: number) {
    const conexoes = [...io.of('/').sockets.values()].filter((s) => s.data.usuarioId === usuarioId);
    if (conexoes.length === 0) return;
    const escolha = escolhas.get(usuarioId) ?? 'auto';
    const novo: StatusPessoa =
      escolha === 'invisivel'
        ? 'offline'
        : escolha === 'naoIncomodar'
          ? 'naoIncomodar'
          : escolha === 'ausente'
            ? 'ausente'
            : conexoes.some((s) => !ausentes.has(s.id))
              ? 'online'
              : 'ausente';
    const antes = status.get(usuarioId) ?? 'offline';
    if (antes === novo) return;
    if (novo === 'offline') status.delete(usuarioId);
    else status.set(usuarioId, novo);
    emitirStatus(usuarioId, novo);
  }
  const lerEscolha = (valor: unknown): EscolhaStatus | undefined =>
    typeof valor === 'string' && (ESCOLHAS_STATUS as string[]).includes(valor) ? (valor as EscolhaStatus) : undefined;
  const presenca = criarPresenca((tipo, usuarioId, motivo) => {
    if (tipo === 'offline') escolhas.delete(usuarioId);
    if (tipo === 'offline' && status.delete(usuarioId)) emitirStatus(usuarioId, 'offline');
    try {
      registrarAuditoria(banco, { tipo, atorId: usuarioId, detalhes: motivo ? { motivo } : undefined });
    } catch (erro) {
      app.log.error(erro);
    }
  }, config.carenciaOfflineMs);
  const lk = config.livekit;
  const salas = lk ? new RoomServiceClient(lk.urlInterna, lk.chave, lk.segredo) : undefined;
  const removerDaMidia: RemoverDaMidia | undefined = salas
    ? async (usuarioId, canalVozId) => {
        try {
          await salas.removeParticipant(salaLivekit(canalVozId), String(usuarioId));
        } catch (erro) {
          // Já saiu da sala (404) é o caso comum; o resto vai ao log.
          if (!/not.?found|does not exist/i.test(String((erro as Error)?.message))) throw erro;
        }
      }
    : undefined;
  // mover-e-afk (A7): na sala de AFK, quem já estava lá deixa de poder publicar (sem derrubar a conexão).
  const calarNaMidia = salas
    ? async (usuarioId: number, canalVozId: number) => {
        await salas.updateParticipant(salaLivekit(canalVozId), String(usuarioId), undefined, { canPublish: false, canSubscribe: true, canPublishData: false });
      }
    : undefined;
  // A tela é criada depois da voz, mas a voz avisa quem saiu (libera a trava de transmissão).
  // (o callback só roda depois, quando alguém sai; a essa altura `tela` já existe)
  const silenciarFaixa = salas ? (sala: string, identidade: string, sid: string) => salas.mutePublishedTrack(sala, identidade, sid, true).then(() => undefined) : undefined;
  const voz = criarVoz(io, banco, (e) => app.log.error(e), {
    carenciaMs: config.carenciaOfflineMs,
    prazoMoverMs: config.prazoMoverMs,
    removerDaMidia,
    calarNaMidia,
    aoSair: (u, c) => {
      tela.saiuDaVoz(u, c);
      musica.saiuDaVoz(c);
      chamar.saiuDaVoz(u);
    },
    aoEntrar: (u, c) => chamar.entrouNaVoz(u, c),
    aoMudar: () => pontos.atualizar(),
  });
  const tela = criarTela(io, banco, voz, (e) => app.log.error(e), () => pontos.atualizar());
  /** Estado da loja com o que vale agora para a conta (pocoes-e-bonus RF-6, RN-4). */
  // explicar-bonus (RN-4, RN-6): só os números dos bônus, campo a campo (nada do caos nem do roubo).
  const { transmissaoPct, juntosPct, sequenciaPctDia, sequenciaMaxPct, minutosDia } = config.pontos.bonus;
  const regrasBonus: RegrasBonusDto = { transmissaoPct, juntosPct, sequenciaPctDia, sequenciaMaxPct, minutosDia };
  function estadoDe(usuarioId: number): LojaEstadoDto {
    return estadoLoja(banco, usuarioId, Date.now(), { cfg: config.pontos, conta: pontos.contexto(usuarioId), jogoDetectado: !!atividades.get(usuarioId)?.jogo });
  }
  const pontos = criarPontos({
    // mover-e-afk (RN-14): tempo na sala de AFK não conta pontos.
    participantes: () =>
      voz
        .participantes()
        .filter((p) => !ehSalaAfk(banco, p.canalVozId))
        .map((p) => ({ ...p, jogo: atividades.get(p.usuarioId)?.jogo, transmitindo: tela.transmitindo(p.usuarioId, p.canalVozId) })),
    minutoMs: config.pontos.minutoMs,
    bonus: config.pontos.bonus,
    grupos: () => ({ compradores: compradoresGrupo(banco), milesimos: config.pontos.pocoes.grupoMilesimos }),
    creditar: (u, minutos, movimentoId, ctx) => creditarVoz(banco, u, { minutos, ...ctx }, movimentoId, config.pontos),
    avisar: (u) => {
      // O aviso de bônus mudado chega depois (setImmediate): o servidor pode ter fechado.
      if (banco.open) io.to(salaUsuario(u)).emit('loja:estado', estadoDe(u));
    },
    registrarErro: (e) => app.log.error(e),
  });
  const soundboard = criarSoundboard(io, banco, voz, (e) => app.log.error(e));
  // celular: a sessão com o app aberto recebe pelo socket; as outras (com aparelho registrado) recebem o aviso.
  const contaServico = lerContaServico(config.push.credencial);
  const push = criarPush({
    banco,
    transporte: contaServico ? criarTransporteFcm(contaServico) : undefined,
    conectada: (h) => [...io.of('/').sockets.values()].some((s) => s.data.tokenHash === h),
    registrarErro: (e) => app.log.error(e),
  });
  // chamar-tocando (RN-1): o status que todos veem (offline e invisível ficam fora do mapa).
  const chamar = criarChamar(io, banco, voz, (id) => status.get(id), push, (e) => app.log.error(e), config.chamadoDuracaoMs);
  const musica = criarMusica(io, config, voz, (e) => app.log.error(e), banco);

  io.use((socket, next) => {
    const token: unknown = socket.handshake.auth?.token;
    let usuarioId: number | undefined;
    try {
      usuarioId = typeof token === 'string' && token ? usuarioDaSessao(banco, token) : undefined;
    } catch (erro) {
      // Falha do banco (ex.: travado): erro transitório, o cliente tenta de novo.
      app.log.error(erro);
      return next(new Error('erro_interno'));
    }
    if (usuarioId === undefined) return next(new Error(ERRO_HANDSHAKE_NAO_AUTENTICADO));
    socket.data.usuarioId = usuarioId;
    socket.data.tokenHash = hashToken(token as string);
    // Uma conexão por servidor: o app manda qual (o principal, se não mandar); só quem participa entra.
    const pedido = Number(socket.handshake.auth?.comunidade ?? COMUNIDADE_PRINCIPAL);
    const comunidadeId = Number.isInteger(pedido) && pedido > 0 ? pedido : COMUNIDADE_PRINCIPAL;
    try {
      if (!existeComunidade(banco, comunidadeId) || !membroNaComunidade(banco, comunidadeId, usuarioId)) return next(new Error('nao_membro'));
    } catch (erro) {
      app.log.error(erro);
      return next(new Error('erro_interno'));
    }
    socket.data.comunidadeId = comunidadeId;
    socket.data.baseServidor = baseDoServidor(config, socket.handshake.headers, socket.handshake.secure) + caminhoComunidade(comunidadeId);
    next();
  });

  io.on('connection', (socket: SocketTofalando) => {
    try {
      aoConectar(socket);
    } catch (erro) {
      app.log.error(erro);
      socket.disconnect(true);
    }
  });

  function aoConectar(socket: SocketTofalando) {
    const comunidadeId = socket.data.comunidadeId;
    const eu = buscarPorId(banco, socket.data.usuarioId);
    if (!eu) {
      derrubar(socket, 'sessao_invalida');
      return;
    }
    void socket.join([salaUsuario(eu.id), salaComunidade(comunidadeId)]);
    // Tudo do servidor desta conexão: canais, membros (com o cargo de lá), cargos, sons, voz e telas dos canais de lá.
    const membros = listarMembros(banco, comunidadeId);
    const ids = new Set(membros.map((m) => m.id));
    const canais = listarCanais(banco, comunidadeId);
    const daqui = new Set(canais.map((c) => c.id));
    // Conversas diretas com quem está neste servidor ou é amigo (amizade vale em todos os servidores).
    const amizades = listarAmizades(banco, eu.id);
    const amigos = new Set(amizades.filter((a) => a.situacao === 'amigo').map((a) => a.usuarioId));
    const dms = listarDmsNaComunidade(banco, eu.id, comunidadeId);
    const ola: OlaPayload = {
      servidor: {
        nome: nomeComunidade(banco, comunidadeId, config.nomeServidor) ?? config.nomeServidor,
        id: comunidadeId,
        donoId: donoDa(banco, comunidadeId),
        iconeUrl: iconeComunidade(banco, comunidadeId),
        afk: afkDa(banco, comunidadeId),
      },
      convite: { link: montarLinkConvite(socket.data.baseServidor, conviteDa(banco, comunidadeId) ?? '') },
      eu: paraDto(membros.find((m) => m.id === eu.id) ?? eu),
      meuCastigo: meuCastigo(banco, comunidadeId, eu.id),
      usuarios: membros.map((m) => paraDto(m)),
      funcoes: listarFuncoes(banco, comunidadeId),
      canais,
      dms,
      naoLidas: naoLidasDaComunidade(banco, eu.id, comunidadeId, { canais, dms }),
      sons: listarSons(banco, comunidadeId),
      voz: voz.estados().filter((e) => daqui.has(e.canalVozId)),
      presencas: {},
      transmissoes: tela.transmissoes().filter((t) => daqui.has(t.canalVozId)),
      musica: musica.estados().filter((m) => daqui.has(m.canalVozId)),
      amizades,
      conhecidos: conhecidosDe(banco, eu.id, comunidadeId),
      loja: estadoDe(eu.id),
      audiosLoja: audiosDaConta(banco, eu.id),
      recursos: { fixar: true, busca: true, push: push.ligado(), chamar: true, chamadoV2: true, reordenarCanais: true, pocoes: true, envios: true },
      regrasBonus,
      avisosEnvios: avisosDe(banco, eu.id),
      ...(ehAdminDaInstalacao(banco, eu.id) ? { enviosPendentes: totalPendentes(banco) } : {}),
    };
    registrarEventosCanais(io, socket, banco, armazem, voz, (e) => app.log.error(e));
    voz.registrar(socket);
    soundboard.registrar(socket);
    chamar.registrar(socket);
    musica.registrar(socket);
    tela.registrar(socket);
    registrarEventosMensagens(io, socket, banco, armazem, (e) => app.log.error(e), config.gif, push);
    registrarEventosAmizades(io, socket, banco, (e) => app.log.error(e), reenviarVisibilidade);
    presenca.entrou(eu.id);
    // RN-25: quem reconecta já ausente avisa no handshake (sem piscar "online" para os outros).
    if (socket.handshake.auth?.ausente === true) ausentes.add(socket.id);
    // Backlog v2, item 2: o status escolhido também vem no handshake (quem está invisível não pisca online).
    const escolhaInicial = lerEscolha(socket.handshake.auth?.status);
    const atividadeAntesDoOla = JSON.stringify(atividadeVisivel(eu.id) ?? null);
    if (escolhaInicial) escolhas.set(eu.id, escolhaInicial);
    recalcularStatus(eu.id);
    // Outro computador que chega invisível (ou deixa de estar) muda o que os outros veem da atividade.
    const atividadeDoOla = atividadeVisivel(eu.id) ?? null;
    if (JSON.stringify(atividadeDoOla) !== atividadeAntesDoOla) emitirAtividade(eu.id, atividadeDoOla);
    ola.presencas = Object.fromEntries([...status].filter(([id]) => ids.has(id) || amigos.has(id)));
    ola.atividades = Object.fromEntries(
      [...atividades.keys()].filter((id) => ids.has(id) || amigos.has(id)).flatMap((id) => (atividadeVisivel(id) ? [[String(id), atividadeVisivel(id)!]] : [])),
    );
    socket.emit('ola', ola);
    socket.on('presenca:ausente', (dados) => {
      const ausente = typeof dados === 'object' && dados !== null && (dados as { ausente?: unknown }).ausente === true;
      // Repetição não muda nada (nem gera aviso para todos).
      if (ausente === ausentes.has(socket.id)) return;
      if (ausente) ausentes.add(socket.id);
      else ausentes.delete(socket.id);
      recalcularStatus(eu.id);
    });
    socket.on('presenca:escolher', (dados) => {
      const escolha = lerEscolha(typeof dados === 'object' && dados !== null ? (dados as { status?: unknown }).status : undefined);
      if (!escolha) return;
      const atividadeAntes = JSON.stringify(atividadeVisivel(eu.id) ?? null);
      escolhas.set(eu.id, escolha);
      recalcularStatus(eu.id);
      // Ficar invisível esconde a atividade (e voltar mostra de novo).
      const atividadeDepois = atividadeVisivel(eu.id) ?? null;
      if (JSON.stringify(atividadeDepois) !== atividadeAntes) emitirAtividade(eu.id, atividadeDepois);
    });
    socket.on('presenca:atividade', (dados) => {
      receberAtividade(eu.id, lerAtividade(typeof dados === 'object' && dados !== null ? (dados as { atividade?: unknown }).atividade : null));
    });
    socket.on('disconnect', () => {
      ausentes.delete(socket.id);
      presenca.saiu(eu.id);
      // Sem nenhuma conexão: a atividade some (não fica "jogando" offline).
      if (![...io.of('/').sockets.values()].some((s) => s.data.usuarioId === eu.id)) {
        const adiada = atividadeAdiada.get(eu.id);
        if (adiada) clearTimeout(adiada.relogio);
        atividadeAdiada.delete(eu.id);
        definirAtividade(eu.id, null);
      }
      // Ainda há outro computador conectado: o status passa a ser o dele.
      recalcularStatus(eu.id);
    });
  }

  function derrubar(socket: SocketTofalando, motivo: MotivoRevogacao, detalhe?: string | null) {
    voz.revogar(socket.data.usuarioId, socket.id);
    socket.emit('sessao:revogada', detalhe !== undefined ? { motivo, detalhe } : { motivo });
    socket.disconnect(true);
  }

  const tempoReal: TempoReal = {
    io,
    voz,
    async conferirFaixaTela(usuarioId, canalVozId, faixa, silenciar = silenciarFaixa) {
      if (!tela.faixaForaDaRegra(usuarioId, canalVozId, faixa.largura, faixa.altura, faixa.soAudio)) return false;
      await silenciar?.(salaLivekit(canalVozId), String(usuarioId), faixa.sid);
      return true;
    },
    cargoMudou: (usuarioId) => tela.cargoMudou(usuarioId),
    tirarDaComunidade(usuarioId, comunidadeId, motivo = 'fora_do_servidor', detalhe) {
      for (const s of io.of('/').sockets.values()) if (s.data.usuarioId === usuarioId && s.data.comunidadeId === comunidadeId) derrubar(s, motivo, detalhe);
      // Quem ficou deixa de ver a pessoa (e ela a eles), se não restar outro servidor em comum nem amizade (RF-7).
      for (const m of idsDosMembros(banco, comunidadeId)) if (m !== usuarioId) reenviarVisibilidade(usuarioId, m);
    },
    push,
    entregarMensagemDm(mensagem) {
      const dm = mensagem.dmId !== null ? buscarDm(banco, mensagem.dmId) : undefined;
      if (dm) entregarMensagemDm(io, banco, dm.participantes, mensagem, push);
    },
    entrouNaComunidade(usuarioId, comunidadeId) {
      for (const m of idsDosMembros(banco, comunidadeId)) if (m !== usuarioId) reenviarVisibilidade(usuarioId, m);
    },
    tirarDaVoz(usuarioId, comunidadeId) {
      const p = voz.presenca(usuarioId);
      if (!p || (comunidadeDoCanal(banco, p.canalVozId) ?? 1) !== comunidadeId) return;
      io.to(p.socketId).emit('voz:tirado', { motivo: 'castigo' });
      voz.revogar(usuarioId, p.socketId);
    },
    avisarCastigo(usuarioId, comunidadeId, castigo) {
      for (const s of io.of('/').sockets.values()) if (s.data.usuarioId === usuarioId && s.data.comunidadeId === comunidadeId) s.emit('moderacao:castigo', castigo);
    },
    fecharComunidade(comunidadeId) {
      for (const s of io.of('/').sockets.values()) if (s.data.comunidadeId === comunidadeId) derrubar(s, 'fora_do_servidor');
    },
    avisarAudiosLoja() {
      for (const s of io.sockets.sockets.values()) {
        const u = (s.data as { usuarioId?: number }).usuarioId;
        if (u !== undefined) s.emit('loja:audios', audiosDaConta(banco, u));
      }
    },
    avisarEnvioDecidido(usuarioId, envioId) {
      const aviso = avisosDe(banco, usuarioId).find((a) => a.id === envioId);
      if (aviso) io.to(salaUsuario(usuarioId)).emit('envio:decidido', aviso);
    },
    avisarEnviosPendentes() {
      const total = totalPendentes(banco);
      for (const s of io.sockets.sockets.values()) {
        const u = (s.data as { usuarioId?: number }).usuarioId;
        if (u !== undefined && ehAdminDaInstalacao(banco, u)) s.emit('envios:pendentes', total);
      }
    },
    estadoLoja: (usuarioId) => estadoDe(usuarioId),
    avisarRoubo(vitimaId, roubo) {
      io.to(salaUsuario(vitimaId)).emit('pontos:roubado', roubo);
    },
    avisarLoja(usuarioId) {
      // pocoes-e-bonus: uma poção de grupo comprada muda o que vale para o canal; o contador avisa quem mudou.
      pontos.atualizar();
      io.to(salaUsuario(usuarioId)).emit('loja:estado', estadoDe(usuarioId));
    },
    revogarToken(tokenHash, motivo) {
      for (const s of io.of('/').sockets.values()) if (s.data.tokenHash === tokenHash) derrubar(s, motivo);
    },
    revogarUsuario(usuarioId, motivo) {
      for (const s of io.of('/').sockets.values()) if (s.data.usuarioId === usuarioId) derrubar(s, motivo);
    },
    conferirSessoes() {
      for (const s of io.of('/').sockets.values()) if (!sessaoValida(banco, s.data.tokenHash)) derrubar(s, 'sessao_invalida');
    },
  };

  const relogio = setInterval(() => {
    try {
      tempoReal.conferirSessoes();
    } catch (erro) {
      app.log.error(erro);
    }
  }, config.intervaloSessaoMs);
  relogio.unref();
  // Pontos e loja: credita os minutos completos de quem continua em voz sem mudar nada.
  const tiquePontos = setInterval(() => {
    if (banco.open) pontos.atualizar();
  }, config.pontos.tiqueMs);
  tiquePontos.unref();

  // Fecha as conexões antes do servidor HTTP; o engine não tenta fechar o servidor do Fastify.
  app.addHook('preClose', async () => {
    clearInterval(relogio);
    clearInterval(tiquePontos);
    voz.fechar();
    push.fechar();
    chamar.fechar();
    presenca.iniciarFechamento();
    io.local.disconnectSockets(true);
    io.engine.close();
    presenca.fechar();
  });

  return tempoReal;
}
