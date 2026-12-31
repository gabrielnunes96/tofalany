import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  ATIVIDADE_PADRAO,
  type ChamadoVozDto,
  type MotivoFimChamado,
  CHAMADO_DURACAO_MS,
  type AtividadeDto,
  type PreferenciasAtividade,
  separarComunidade,
  SOM_INTERVALO_MS,
  LIMITE_TELAS_POR_CANAL,
  ATALHOS_PADRAO,
  AUDIO_PADRAO,
  DIGITANDO_DURACAO_MS,
  type AcaoAtalho,
  type StatusPessoa,
  type StatusVisivel,
  type EscolhaStatus,
  type Tema,
  type PartesOcultas,
  type Atalhos,
  type AtalhosSons,
  type LarguraColunas,
  COLUNA_CANAIS,
  COLUNA_MEMBROS,
  limitesColunas,
  limitar,
  ATALHOS_SONS_PADRAO,
  limparOrfaos,
  resolverAtalhoSom,
  textoAtalho,
  type PreferenciasAudio,
  type PreferenciasPessoas,
  type PreferenciasSons,
  type PreferenciasNotificacoes,
  type PreferenciasTela,
  type QualidadeTela,
  TELA_PADRAO,
  qualidadesPermitidas,
  qualidadesDosVales,
  QUALIDADES_VALE,
  TEMAS_LOJA,
  temaPermitido,
  type LojaEstadoDto,
  NOTIFICACOES_PADRAO,
  SONS_PADRAO,
  type Destino,
  type GifConfig,
  type MensagemDto,
  type MotivoRevogacao,
  type TipoCanal,
  type UsuarioDto,
  permissoesDe,
  type Permissao,
  IDENTIDADE_BOT_MUSICA,
  VOLUME_BOT_PADRAO,
  type AcaoFechar,
  acaoAoFechar,
  lerComandoMusica,
  type ComandoMusica,
  type ConviteLink,
} from '@tofalando/shared';
import { useShallow } from 'zustand/react/shallow';
import { ContextoLoja, criarLoja } from '../estado/loja';
import { conectarTempoReal, type ConexaoTempoReal } from '../servicos/tempo-real';
import { criarApi, ErroApiCliente } from '../servicos/api';
import { registrarSaidaVoz } from '../servicos/saida-voz';
import { AvisoVoz } from '../componentes/AvisoVoz';
import { AvisoTransmissaoBonus } from '../componentes/AvisoTransmissaoBonus';
import { AvisoRoubo, IndicadoresPontos, textoRoubado } from '../componentes/IndicadoresPontos';
import { PainelFixadas } from '../componentes/PainelFixadas';
import { criarFiltroRepeticao, deveTocar, somAoAbrir, somAoFechar, sonsAoMudarEspectadores, type SomTransmissao } from '../estado/sons-transmissao';
import { useModoCameras, voltarCamerasAoLugar } from '../servicos/modo-cameras';
import { assistindoTransmissao, controlesAoTrocar, deveIrParaAfk, INTERVALO_VIGIA_AFK_MS, relogioAfk } from '../estado/afk';
import { AVISO_CHAMADO_MS, chamavel, deveTocarChamado, textoFimChamado, tocarRepetido } from '../estado/chamar';
import { PainelBusca } from '../componentes/PainelBusca';
import { criarKlipy } from '../servicos/gif';
import { ProcurarAtualizacao } from '../componentes/ProcurarAtualizacao';
import { CartaoPessoa } from '../componentes/CartaoPessoa';
import { PerfilCompleto } from '../componentes/PerfilCompleto';
import { ContextoPerfil } from '../componentes/ContextoPerfil';
import { ContextoConvite } from '../componentes/ContextoConvite';
import { VolumeChamada } from '../componentes/VolumeChamada';
import { BotaoAtualizarServidor } from '../componentes/BotaoAtualizarServidor';
import type { ResultadoPedido } from '../servicos/atualizar-servidor';
import { fundoDaLinha } from '../componentes/fundoPerfil';
// A sala de voz (livekit-client, WebRTC) só carrega na primeira entrada na voz (R-7: memória ociosa).
import type { SalaVoz, VideoSala } from '../servicos/voz';
import { AVISO_SEM_SOM_SISTEMA, descartarPortaSom, escutarPortaSom } from '../servicos/som-externo';
import { criarSonsVoz, type SomVoz, type SonsVoz } from '../servicos/sons-voz';
import { criarTocadorSoundboard, type TocadorSoundboard } from '../servicos/soundboard';
import { PainelSoundboard } from '../componentes/PainelSoundboard';
import { Divisoria } from '../componentes/Divisoria';
import { GradeVideos } from '../componentes/GradeVideos';
import { SeletorTela, somParaLembrar, type FonteTela } from '../componentes/SeletorTela';
import { PainelTransmissao } from '../componentes/PainelTransmissao';
import { PreviaLocal } from '../componentes/PreviaLocal';
import { TelaEditarServidor } from './TelaEditarServidor';
import { DialogoModeracao, type TipoModeracao } from '../componentes/DialogoModeracao';
import { Espectadores } from '../componentes/Espectadores';
import { PainelMusica } from '../componentes/PainelMusica';
import { Icone } from '../componentes/Icone';
import { SeletorStatus } from '../componentes/SeletorStatus';
import { MenuPessoa } from '../componentes/MenuPessoa';
import { ponte } from '../servicos/ponte';
import { testarServidor } from '../servicos/servidor';
import { TelaAuditoria, type PessoaFiltro } from './TelaAuditoria';
import { TelaPerfil } from './TelaPerfil';
import { TelaMembros } from './TelaMembros';
import { TelaConvite } from './TelaConvite';
import { TelaSons } from './TelaSons';
import { TelaLoja } from './TelaLoja';
import { TelaToOuvini } from './TelaToOuvini';
import { TelaAudiosLoja } from './TelaAudiosLoja';
import { TelaRelatar } from './TelaRelatar';
import { TelaEnvios } from './TelaEnvios';
import { AvisoEnvio } from '../componentes/AvisoEnvio';
import { sistemaDoAgente } from '../componentes/situacaoEnvio';
import { AparelhosConectados } from '../componentes/AparelhosConectados';
import { useTelaEstreita } from '../servicos/tela-estreita';
import { TelaConfiguracoes, type SecaoConfig } from './TelaConfiguracoes';
import { SegurancaConta } from '../componentes/SegurancaConta';
import { NotasDasVersoes } from '../componentes/JanelaNovidades';
import { Avatar } from '../componentes/Avatar';
import { StatusPonto, TEXTO_STATUS } from '../componentes/StatusPonto';
import { ContextoPrevia, criarBuscaPrevia } from '../componentes/Previa';
import { BarraLateral, type AbaBarra } from '../componentes/BarraLateral';
import { CanalAberto } from '../componentes/CanalAberto';
import { podeSerComando, type OpcoesEnvio } from '../componentes/MensagensCanal';
import { DmAberta } from '../componentes/DmAberta';
import { chaveCanal, chaveDm, type Chave, type Historico } from '../estado/loja';
import { decidirAvisoPresenca, decidirMensagemNova } from '../estado/notificar';
import { ordenarMembros } from '../estado/ordemMembros';
import { textosAtividade } from '../estado/atividade';

interface Props {
  /** Backlog v2, item 7: o nome do servidor chegou (vai para a coluna de servidores). */
  aoNomeServidor?: (nome: string, icone?: string | null) => void;
  /** A tela está escondida (a pessoa olha outro servidor) e só segura a voz daqui: não notifica nem marca como lido. */
  oculta?: boolean;
  /** Entrou ou saiu da voz neste servidor. */
  aoVoz?: (v: { canal: string; servidor: string } | null) => void;
  /** A pessoa está na voz de outro servidor (a tela dele está escondida). */
  vozEmOutro?: { canal: string; servidor: string; aoVoltar: () => void; aoDesconectar: () => void } | null;
  /** Muda (contador) quando a pessoa pede, de outro servidor, para sair da voz daqui. */
  pedidoSairVoz?: number;
  servidorUrl: string;
  token: string;
  /** Usuário de /api/eu, mostrado até o retrato do tempo real chegar. */
  usuarioInicial: UsuarioDto;
  aoSair: () => void;
  aoTrocarServidor: () => void;
  /** A sessão acabou (com o detalhe da moderação, se houver) — `url` diz de qual tela (a da voz pode estar escondida). */
  aoSessaoRevogada: (motivo: MotivoRevogacao, detalhe?: string | null, url?: string) => void;
  /** Saí deste servidor ou ele foi excluído: a coluna tira o ícone e vai para outro. */
  aoSairDoServidor?: () => void;
  /** qualidade-de-vida, RF-4: link de convite clicado numa mensagem (mesmo endereço). */
  aoConvite?: (convite: ConviteLink) => Promise<string | null>;
  /** qualidade-de-vida, RF-5: "Atualizar o app" do menu do usuário (quem conduz é o App). */
  aoAtualizarApp?: () => void;
  /** qualidade-de-vida, RF-1: administrador da instalação (do servidor principal): vê o ToOuvini em qualquer servidor. */
  adminDaInstalacao?: boolean;
}

/** Estado de voz enviado ao servidor (mute/deafen/câmera chegam nas T16 e T20). */
const estadoVoz = (canalVozId: number | null, sid?: string, c: { mudo: boolean; surdo: boolean; camera?: boolean } = { mudo: false, surdo: false }, motivo?: 'afk') => ({
  canalVozId,
  mudo: c.mudo || c.surdo,
  surdo: c.surdo,
  camera: !!c.camera,
  sid,
  ...(motivo ? { motivo } : {}),
});

/** mover-e-afk: aviso da sala de voz que não vale na AFK (lá ninguém publica o microfone, de propósito). */
export const avisoDaAfk = (texto: string | null) => !!texto && /enviar o microfone|só para ouvir/.test(texto);

/** O que espera para ser gravado no disco (sliders mandam dezenas de mudanças). */
interface GravacaoAdiada {
  pessoas?: { servidor: string; valor: PreferenciasPessoas };
  audio?: PreferenciasAudio;
  sons?: PreferenciasSons;
}

/** Qualidades que a loja libera agora: vales ativos; o administrador da instalação, todos os vales (2K só por cargo). */
const valesDe = (pontos: LojaEstadoDto | null): QualidadeTela[] =>
  !pontos ? [] : pontos.tudoLiberado ? QUALIDADES_VALE : qualidadesDosVales(pontos.vales, Date.now());

/**
 * relatar-bugs-e-melhorias (RN-6): avisos já fechados nesta execução, por instalação. Outra TelaPrincipal viva (voz noutro
 * servidor) pode ter recebido o mesmo aviso no ola dela.
 */
const avisosFechados = new Set<string>();

type Vista = 'relatar' | 'envios' | 'canal' | 'auditoria' | 'membros' | 'convite' | 'sons' | 'toouvini' | 'audios-loja' | 'servidor' | 'loja';

/** "c:1" → { canalId: 1 }; "d:2" → { dmId: 2 }. */
const destinoDe = (chave: Chave): Destino => {
  const id = Number(chave.slice(2));
  return chave.startsWith('c:') ? { canalId: id } : { dmId: id };
};

/** Tela logada: barra de canais, canal aberto (ou telas de perfil/administração) e membros. */
export function TelaPrincipal(props: Props) {
  // Cada tela (servidor) tem a sua loja: a do servidor com voz fica viva, escondida, enquanto a pessoa olha outro.
  const [useLoja] = useState(criarLoja);
  return (
    <ContextoLoja.Provider value={useLoja}>
      <TelaDoServidor {...props} useLoja={useLoja} />
    </ContextoLoja.Provider>
  );
}

function TelaDoServidor({
  servidorUrl,
  token,
  usuarioInicial,
  aoSair,
  aoTrocarServidor,
  aoSessaoRevogada,
  aoNomeServidor,
  aoSairDoServidor,
  aoConvite,
  adminDaInstalacao = false,
  aoAtualizarApp,
  oculta = false,
  aoVoz,
  vozEmOutro,
  pedidoSairVoz = 0,
  useLoja,
}: Props & { useLoja: ReturnType<typeof criarLoja> }) {
  const ocultaRef = useRef(oculta);
  useEffect(() => {
    ocultaRef.current = oculta;
  }, [oculta]);
  const vozEmOutroRef = useRef(!!vozEmOutro);
  useEffect(() => {
    vozEmOutroRef.current = !!vozEmOutro;
  }, [vozEmOutro]);
  const {
    conexao,
    eu,
    usuarios,
    funcoes,
    nomeServidor,
    iconeServidor,
    atividades,
    canais,
    canalAtivo,
    linkConvite,
    dms,
    dmAtiva,
    naoLidas,
    sons,
    voz,
    falando,
    presencas,
    transmissoes,
    musica,
    amizades,
    conhecidos,
  } = useLoja(
    useShallow((s) => ({
      voz: s.voz,
      falando: s.falando,
      transmissoes: s.transmissoes,
      musica: s.musica,
      amizades: s.amizades,
      conhecidos: s.conhecidos,
      presencas: s.presencas,
      naoLidas: s.naoLidas,
      sons: s.sons,
      dms: s.dms,
      dmAtiva: s.dmAtiva,
      conexao: s.conexao,
      eu: s.eu,
      usuarios: s.usuarios,
      funcoes: s.funcoes,
      nomeServidor: s.nomeServidor,
      atividades: s.atividades,
      iconeServidor: s.iconeServidor,
      canais: s.canais,
      canalAtivo: s.canalAtivo,
      linkConvite: s.linkConvite,
    })),
  );
  const acoes = useLoja(
    useShallow((s) => ({
      receberFixadas: s.receberFixadas,
      pedirIrAte: s.pedirIrAte,
      definirConexao: s.definirConexao,
      aplicarOla: s.aplicarOla,
      adicionarUsuario: s.adicionarUsuario,
      atualizarUsuario: s.atualizarUsuario,
      atualizarConhecido: s.atualizarConhecido,
      removerUsuario: s.removerUsuario,
      definirLinkConvite: s.definirLinkConvite,
      salvarCanal: s.salvarCanal,
      aplicarOrdemCanais: s.aplicarOrdemCanais,
      removerCanal: s.removerCanal,
      abrirCanal: s.abrirCanal,
      salvarDm: s.salvarDm,
      contarNaoLida: s.contarNaoLida,
      definirFuncoes: s.definirFuncoes,
      zerarNaoLidas: s.zerarNaoLidas,
      aplicarLeitura: s.aplicarLeitura,
      descontarApagada: s.descontarApagada,
      definirSons: s.definirSons,
      definirVoz: s.definirVoz,
      iniciarTransmissao: s.iniciarTransmissao,
      pararTransmissao: s.pararTransmissao,
      servidorAtualizado: s.servidorAtualizado,
      definirAtividade: s.definirAtividade,
      espectadoresDaTransmissao: s.espectadoresDaTransmissao,
      definirMusica: s.definirMusica,
      definirAmizades: s.definirAmizades,
      definirPontos: s.definirPontos,
      definirAudiosLoja: s.definirAudiosLoja,
      receberAvisoEnvio: s.receberAvisoEnvio,
      fecharAvisoEnvio: s.fecharAvisoEnvio,
      definirEnviosPendentes: s.definirEnviosPendentes,
      definirPresenca: s.definirPresenca,
      definirFalando: s.definirFalando,
      salvarSom: s.salvarSom,
      tirarSom: s.tirarSom,
      abrirDm: s.abrirDm,
      adicionarMensagem: s.adicionarMensagem,
      atualizarMensagem: s.atualizarMensagem,
      removerMensagem: s.removerMensagem,
      aplicarReacoes: s.aplicarReacoes,
      registrarDigitando: s.registrarDigitando,
      limpar: s.limpar,
    })),
  );
  const [vista, setVista] = useState<Vista>('canal');
  const [copiado, setCopiado] = useState<string | null>(null);
  // infra-e-atualizacao (RF-5): resposta do "Atualizar o servidor agora", com o próprio prazo (não some com o do convite).
  const [pedidoAtualizacao, setPedidoAtualizacao] = useState<ResultadoPedido | null>(null);
  const prazoPedidoRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(prazoPedidoRef.current), []);
  const [pessoasAuditoria, setPessoasAuditoria] = useState<PessoaFiltro[]>([]);
  const conexaoRef = useRef<ConexaoTempoReal | null>(null);
  const chaveAbertaRef = useRef<Chave | null>(null);
  // RF-13: sala de voz (uma por vez) e o canal em que estou.
  const salaVozRef = useRef<SalaVoz | null>(null);
  const minhaVozRef = useRef<number | null>(null);
  /** Moderação: o meu castigo aqui (com o motivo, que só eu recebo). */
  const [meuCastigo, setMeuCastigo] = useState<{ ate: number; motivo: string | null } | null>(null);
  const [dialogoModeracao, setDialogoModeracao] = useState<{ tipo: TipoModeracao; usuarioId: number } | null>(null);
  const [minhaVoz, setMinhaVozEstado] = useState<number | null>(null);
  const [avisoVoz, setAvisoVoz] = useState<string | null>(null);
  const [avisoRoubo, setAvisoRoubo] = useState<{ texto: string; n: number } | null>(null);
  const [entrandoVoz, setEntrandoVoz] = useState(false);
  /** RF-31: a mídia da voz caiu e está voltando. */
  const [reconectandoVoz, setReconectandoVoz] = useState(false);
  /** Canal para onde estou entrando (trava contra clique duplo e permite cancelar se o canal sumir). */
  const entrandoRef = useRef<number | null>(null);
  // RN-14: preferências de áudio deste computador (RF-17, RF-18).
  const [audio, setAudio] = useState<PreferenciasAudio>(AUDIO_PADRAO);
  const audioRef = useRef<PreferenciasAudio>(AUDIO_PADRAO);
  const [atalhos, setAtalhos] = useState<Atalhos>(ATALHOS_PADRAO);
  // RF-28/R-3: qualidade padrão e codec deste computador; qualidade da transmissão em curso (para retomar a trava).
  const [telaPrefs, setTelaPrefs] = useState<PreferenciasTela>(TELA_PADRAO);
  const telaRef = useRef(telaPrefs);
  const qualidadeAtualRef = useRef<QualidadeTela>('720p30');
  const telaPorValeRef = useRef(false);
  function mudarTela(novo: PreferenciasTela) {
    telaRef.current = novo;
    setTelaPrefs(novo);
    void ponte()
      .config.gravar({ tela: novo })
      .catch(() => undefined);
  }
  // Backlog v2, item 10: esconder canais, membros e câmeras (Ctrl+B e Ctrl+M; guardado no computador).
  const [ocultos, setOcultos] = useState<PartesOcultas>({ canais: false, membros: false, cameras: false });
  const alternarParte = useCallback((parte: keyof PartesOcultas) => {
    setOcultos((atual) => {
      const novo = { ...atual, [parte]: !atual[parte] };
      void ponte()
        .config.gravar({ ocultos: novo })
        .catch(() => undefined);
      return novo;
    });
  }, []);

  // celular (T5): na tela estreita, canais e membros viram gavetas por cima da conversa (não mexem no que fica guardado).
  const estreito = useTelaEstreita();
  const [gaveta, setGaveta] = useState<'canais' | 'membros' | null>(null);
  const alternarVisao = useCallback(
    (parte: keyof PartesOcultas) => {
      if (estreito && (parte === 'canais' || parte === 'membros')) setGaveta((g) => (g === parte ? null : parte));
      else alternarParte(parte);
    },
    [estreito, alternarParte],
  );
  useEffect(() => {
    // A coluna de servidores (fora desta tela) aparece junto da gaveta de canais.
    if (estreito && gaveta) document.documentElement.dataset.gaveta = gaveta;
    else delete document.documentElement.dataset.gaveta;
    return () => {
      delete document.documentElement.dataset.gaveta;
    };
  }, [estreito, gaveta]);
  useEffect(() => {
    const tecla = (e: globalThis.KeyboardEvent) => {
      if (ocultaRef.current || !e.ctrlKey || e.shiftKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === 'b') alternarParte('canais');
      else if (k === 'm') alternarParte('membros');
      else return;
      e.preventDefault();
    };
    document.addEventListener('keydown', tecla);
    return () => document.removeEventListener('keydown', tecla);
  }, [alternarParte]);
  // Servidores na mesma instalação: sair (membro) ou excluir (quem criou). O principal não sai nem é excluído.
  const { servidorId, donoServidor } = useLoja(useShallow((s) => ({ servidorId: s.servidorId, donoServidor: s.donoServidor })));
  /** Pontos e loja: saldo e itens da conta (null = servidor sem loja, a loja some). */
  const pontos = useLoja((s) => s.pontos);
  const audiosLoja = useLoja((s) => s.audiosLoja);
  /** mover-e-afk: sala de AFK do servidor (null = desligada). */
  const afkServidor = useLoja((s) => s.afk);
  /** video-teatro-cameras-e-sons (RN-2): câmeras flutuantes têm o botão de voltar ao lugar no painel de voz. */
  const modoCameras = useModoCameras();
  /** chat-fixar-e-buscar: o que o servidor oferece e o painel da coluna direita (membros, fixadas ou busca). */
  const recursos = useLoja((s) => s.recursos);
  const regrasBonus = useLoja((s) => s.regrasBonus);
  const avisosEnvios = useLoja((s) => s.avisosEnvios);
  const enviosPendentes = useLoja((s) => s.enviosPendentes);
  const [painelDireito, setPainelDireito] = useState<'membros' | 'fixadas' | 'busca'>('membros');
  /** organizar-a-tela (RF-1): largura escolhida das colunas e a largura da área das colunas (para os limites). */
  const [colunas, setColunas] = useState<LarguraColunas>({});
  const [larguraLayout, setLarguraLayout] = useState(0);
  const observadorLayout = useRef<ResizeObserver | null>(null);
  const layoutRef = useCallback((el: HTMLDivElement | null) => {
    observadorLayout.current?.disconnect();
    observadorLayout.current = null;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const obs = new ResizeObserver(() => setLarguraLayout(el.clientWidth));
    obs.observe(el);
    observadorLayout.current = obs;
    setLarguraLayout(el.clientWidth);
  }, []);
  const mostraCanais = !ocultos.canais;
  const mostraMembros = !(ocultos.membros && painelDireito === 'membros');
  // A área tem o respiro da direita e um vão entre as colunas: o resto é das colunas e da conversa (RN-1, CA-2).
  const vao = 10;
  const disponivel = larguraLayout > 0 ? larguraLayout - vao * ((mostraCanais ? 1 : 0) + (mostraMembros ? 1 : 0) + 1) : 10_000;
  const membrosQuer = colunas.membros ?? COLUNA_MEMBROS.padrao;
  const limCanais = limitesColunas('canais', disponivel, mostraMembros ? Math.min(membrosQuer, COLUNA_MEMBROS.max) : 0);
  const larguraCanais = limitar(colunas.canais ?? COLUNA_CANAIS.padrao, limCanais);
  const limMembros = limitesColunas('membros', disponivel, mostraCanais ? larguraCanais : 0);
  const larguraMembros = limitar(membrosQuer, limMembros);
  function gravarColunas(novo: LarguraColunas) {
    setColunas(novo);
    void ponte()
      .config.gravar({ colunas: novo })
      .catch(() => undefined);
  }
  const [erroFixadas, setErroFixadas] = useState<string | null>(null);
  /** Busca: o texto do campo do topo e o pedido (muda a cada Enter, para buscar de novo o mesmo texto). */
  const [termoBusca, setTermoBusca] = useState('');
  const [buscaPedida, setBuscaPedida] = useState({ termo: '', vez: 0 });
  /** Janela de configurações aberta (e em qual seção); null = fechada. */
  const [configAberta, setConfigAberta] = useState<SecaoConfig | null>(null);
  // pocoes-e-bonus (CA-5): a chave remonta Configurações para abrir em Atividade mesmo se já estava aberta em outra seção.
  const [configChave, setConfigChave] = useState(0);
  async function sairDoServidor() {
    if (!window.confirm(`Sair do servidor ${nomeServidor ?? ''}? Para voltar, você vai precisar de um convite.`)) return;
    try {
      await criarApi(servidorUrl, token).sairComunidade();
      aoSairDoServidor?.();
    } catch (e) {
      // Servidor fora do ar (item 41): não dá para avisar a saída, mas dá para tirar da lista deste computador.
      if (e instanceof ErroApiCliente && e.codigo === 'sem_conexao') {
        if (window.confirm('Não deu para falar com o servidor. Tirar da lista neste computador mesmo assim?')) aoSairDoServidor?.();
        return;
      }
      setAvisoVoz(e instanceof Error ? e.message : 'Não foi possível sair do servidor.');
    }
  }
  async function excluirServidor() {
    if (!window.confirm(`Excluir o servidor ${nomeServidor ?? ''}? Canais, mensagens, sons e cargos dele são apagados para todos, sem volta.`)) return;
    try {
      await criarApi(servidorUrl, token).excluirComunidade();
      aoSairDoServidor?.();
    } catch (e) {
      setAvisoVoz(e instanceof Error ? e.message : 'Não foi possível excluir o servidor.');
    }
  }
  // Versão do servidor (a do app vem da ponte), para o rodapé do menu. Relida a cada (re)conexão (backlog 22):
  // o servidor pode ter sido atualizado e reiniciado com o app aberto.
  const [versaoServidor, setVersaoServidor] = useState<string | null>(null);
  useEffect(() => {
    if (conexao !== 'conectado') return;
    let vivo = true;
    void testarServidor(servidorUrl).then((r) => {
      if (vivo && r.ok) setVersaoServidor(r.valor.versao);
    });
    return () => {
      vivo = false;
    };
  }, [servidorUrl, conexao]);
  // Amigos (valem em todos os servidores): pedir, aceitar e recusar/desfazer.
  const pedirAmizade = (usuarioId: number) =>
    void pedir(
      (c) => c.pedir('amizade:pedir', { usuarioId }),
      (l) => acoes.definirAmizades(l),
    );
  const aceitarAmizade = (usuarioId: number) =>
    void pedir(
      (c) => c.pedir('amizade:aceitar', { usuarioId }),
      (l) => acoes.definirAmizades(l),
    );
  const removerAmizade = (usuarioId: number) =>
    void pedir(
      (c) => c.pedir('amizade:remover', { usuarioId }),
      (l) => acoes.definirAmizades(l),
    );
  // Clique direito numa pessoa: menu com volume, silenciar, mensagem direta e amizade.
  const [menuPessoa, setMenuPessoa] = useState<{ usuarioId: number; x: number; y: number } | null>(null);
  const fecharMenuPessoa = useCallback(() => setMenuPessoa(null), []);
  const abrirMenuPessoa = (usuarioId: number, x: number, y: number) => setMenuPessoa({ usuarioId, x, y });
  // Mini perfil: cartão aberto pelo clique no nome ou na foto (junto do elemento; Esc devolve o foco a ele).
  // T5: o perfil completo (janela) de quem foi aberto pelo "Ver perfil".
  const [perfilCompleto, setPerfilCompleto] = useState<number | null>(null);
  const [cartao, setCartao] = useState<{ usuarioId: number; x: number; y: number; ancora: HTMLElement } | null>(null);
  const cartaoRef = useRef(cartao);
  useEffect(() => {
    cartaoRef.current = cartao;
  }, [cartao]);
  // RF-4: link de convite numa mensagem, só do mesmo endereço do servidor aberto.
  const contextoConvite = useMemo(
    () => (aoConvite ? { base: separarComunidade(servidorUrl).base, atual: servidorUrl, abrir: aoConvite } : null),
    [aoConvite, servidorUrl],
  );
  const abrirPerfil = useCallback((usuarioId: number, ancora: HTMLElement) => {
    const r = ancora.getBoundingClientRect();
    setCartao({ usuarioId, x: r.left, y: r.bottom + 6, ancora });
  }, []);
  const fecharCartao = (devolverFoco: boolean) => {
    const alvo = cartao?.ancora;
    setCartao(null);
    if (devolverFoco && alvo) requestAnimationFrame(() => alvo.isConnected && alvo.focus());
  };
  // Barra lateral: canais ou conversas diretas (abrir uma DM, por notificação ou pelo envelope, troca para Diretas).
  const [abaBarra, setAbaBarra] = useState<AbaBarra>('canais');
  // Ping até o servidor de voz, atualizado a cada 2 s enquanto estou num canal.
  const [ping, setPing] = useState<number | undefined>(undefined);
  useEffect(() => {
    if (minhaVoz === null) return;
    const medir = () => setPing(salaVozRef.current?.latencia());
    const relogio = setInterval(medir, 2000);
    return () => {
      clearInterval(relogio);
      setPing(undefined);
    };
  }, [minhaVoz]);
  // Backlog v2, item 12: prévia da minha transmissão (a faixa local; não gasta banda).
  const [previaMinhaTela, setPreviaMinhaTela] = useState<MediaStreamTrack | undefined>(undefined);
  const [verPrevia, setVerPrevia] = useState(true);
  /** Transmitindo a tela inteira: a prévia em tela cheia apareceria dentro da própria transmissão (espelho infinito). */
  const [previaDaTelaInteira, setPreviaDaTelaInteira] = useState(false);
  const [previaMesmaTela, setPreviaMesmaTela] = useState(false);
  // Backlog v2, item 8: menu do usuário (fecha ao clicar fora ou com Esc).
  const [menuAberto, setMenuAberto] = useState(false);
  useEffect(() => {
    if (!menuAberto) return;
    const fechar = () => setMenuAberto(false);
    const tecla = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && setMenuAberto(false);
    document.addEventListener('click', fechar);
    document.addEventListener('keydown', tecla);
    return () => {
      document.removeEventListener('click', fechar);
      document.removeEventListener('keydown', tecla);
    };
  }, [menuAberto]);
  // Backlog v2, item 9: tema (aplicado no <html>; main.tsx já aplica o guardado ao abrir).
  const [tema, setTema] = useState<Tema>((document.documentElement.dataset.tema as Tema | undefined) ?? 'neon');
  /** Tema em uso (não o da prévia da loja, que só troca o atributo do <html>). */
  const temaRef = useRef(tema);
  function mudarTema(novo: Tema) {
    temaRef.current = novo;
    setTema(novo);
    document.documentElement.dataset.tema = novo;
    void ponte()
      .config.gravar({ tema: novo })
      .catch(() => undefined);
  }
  // Backlog v2, item 2: status escolhido neste servidor (guardado no computador; o servidor recebe ao conectar).
  const [escolhaStatus, setEscolhaStatus] = useState<EscolhaStatus>('auto');
  const escolhaRef = useRef<EscolhaStatus>('auto');
  function mudarStatus(novo: EscolhaStatus) {
    escolhaRef.current = novo;
    setEscolhaStatus(novo);
    conexaoRef.current?.escolherStatus(novo);
    void ponte()
      .config.ler()
      .then((c) => ponte().config.gravar({ statusEscolhido: { ...(c.statusEscolhido ?? {}), [servidorUrl]: novo } }))
      .catch(() => undefined);
  }
  // Backlog v2, 1e: o que fazer ao fechar a janela (padrão: perguntar).
  const [aoFechar, setAoFechar] = useState<AcaoFechar>('perguntar');
  function mudarAoFechar(acao: AcaoFechar) {
    setAoFechar(acao);
    void ponte()
      .config.gravar({ aoFechar: acao })
      .catch(() => undefined);
  }
  // RF-39 a RF-41: notificações deste computador (declaradas antes da leitura do disco, que as preenche).
  const [notif, setNotif] = useState<PreferenciasNotificacoes>(NOTIFICACOES_PADRAO);
  const notifRef = useRef(notif);
  const nomeServidorRef = useRef(nomeServidor);
  useEffect(() => {
    nomeServidorRef.current = nomeServidor;
  }, [nomeServidor]);
  /** Quando chegou o último retrato (ola): logo depois, mudanças de presença não são novidade. */
  const olaEmRef = useRef(0);
  // RF-19/RF-38: volume e silêncio de cada pessoa, deste servidor (RN-26); RF-21: sons de voz.
  const [pessoasVoz, setPessoasVoz] = useState<PreferenciasPessoas>({
    volumes: {},
    silenciados: [],
  });
  const pessoasRef = useRef(pessoasVoz);
  const [prefSons, setPrefSons] = useState<PreferenciasSons>(SONS_PADRAO);
  const sonsRef = useRef(prefSons);
  const sonsVozRef = useRef<SonsVoz | null>(null);
  /** RN-9: entrar e sair da mesma transmissão em menos de 1 s não repete o som. */
  const filtroSonsTela = useRef(criarFiltroRepeticao());
  /** Sons da transmissão: cada um com a sua preferência; nada toca para quem está surdo. */
  const tocarDaTransmissao = (sons: SomTransmissao[]) => {
    for (const som of sons) if (deveTocar(som, sonsRef.current, controlesRef.current.surdo)) sonsVozRef.current?.tocar(som);
  };
  const tocar = (som: SomVoz) => {
    // Com o áudio desligado (deafen), nada toca — nem os avisos.
    if (sonsRef.current.voz && !controlesRef.current.surdo) sonsVozRef.current?.tocar(som);
  };
  /** A pessoa já mexeu nos ajustes por pessoa: a leitura do disco (que chega depois) não desfaz. */
  const mexeuPessoasRef = useRef(false);
  useEffect(() => {
    let vivo = true;
    void ponte()
      .config.ler()
      .then((c) => {
        if (!vivo) return;
        const lido = c.audio ?? AUDIO_PADRAO;
        setAtalhos(c.atalhos ?? ATALHOS_PADRAO);
        const pessoas = c.pessoas?.[servidorUrl] ?? {
          volumes: {},
          silenciados: [],
        };
        if (!mexeuPessoasRef.current) {
          pessoasRef.current = pessoas;
          setPessoasVoz(pessoas);
          salaVozRef.current?.definirPessoas(pessoas);
        }
        notifRef.current = c.notificacoes ?? NOTIFICACOES_PADRAO;
        telaRef.current = c.tela ?? TELA_PADRAO;
        setAoFechar(acaoAoFechar(c));
        if (c.tema) setTema(c.tema);
        if (c.ocultos) setOcultos(c.ocultos);
        if (c.atividade) setPrefAtividade(c.atividade);
        if (c.atalhosSons) setAtalhosSons(c.atalhosSons);
        if (c.colunas) setColunas(c.colunas);
        const escolhida = c.statusEscolhido?.[servidorUrl];
        if (escolhida && escolhaRef.current === 'auto') {
          escolhaRef.current = escolhida;
          setEscolhaStatus(escolhida);
          conexaoRef.current?.escolherStatus(escolhida);
        }
        setTelaPrefs(telaRef.current);
        setNotif(notifRef.current);
        sonsRef.current = c.sons ?? SONS_PADRAO;
        setPrefSons(sonsRef.current);
        sonsVozRef.current?.definirSaida(lido.saidaId);
        audioRef.current = lido;
        setAudio(lido);
        void salaVozRef.current?.aplicarAudio(lido);
      })
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [servidorUrl]);
  // Gravações adiadas (sliders mandam dezenas de mudanças): guardam o que gravar e para qual servidor.
  const pendente = useRef<GravacaoAdiada & { relogio?: ReturnType<typeof setTimeout> }>({});
  const descarregar = () => {
    const p = pendente.current;
    clearTimeout(p.relogio);
    pendente.current = {};
    const parcial = {
      ...(p.pessoas ? { pessoas: { [p.pessoas.servidor]: p.pessoas.valor } } : {}),
      ...(p.audio ? { audio: p.audio } : {}),
      ...(p.sons ? { sons: p.sons } : {}),
    };
    if (Object.keys(parcial).length > 0)
      void ponte()
        .config.gravar(parcial)
        .catch(() => undefined);
  };
  const adiarGravacao = (parcial: GravacaoAdiada) => {
    clearTimeout(pendente.current.relogio);
    pendente.current = { ...pendente.current, ...parcial, relogio: setTimeout(descarregar, 400) };
  };
  // Fechar a janela não desmonta o React: grava o que estava esperando antes.
  useEffect(() => {
    window.addEventListener('beforeunload', descarregar);
    return () => {
      window.removeEventListener('beforeunload', descarregar);
      descarregar();
    };
    // descarregar só usa refs.
  }, []);
  function mudarPessoas(novo: PreferenciasPessoas) {
    mexeuPessoasRef.current = true;
    pessoasRef.current = novo;
    setPessoasVoz(novo);
    salaVozRef.current?.definirPessoas(novo);
    adiarGravacao({ pessoas: { servidor: servidorUrl, valor: novo } });
  }
  const volumePessoa = (id: number | string, volume: number) =>
    mudarPessoas({
      ...pessoasRef.current,
      volumes: { ...pessoasRef.current.volumes, [String(id)]: volume },
    });
  const silenciarPessoa = (id: number, sim: boolean) => {
    const atuais = pessoasRef.current.silenciados.filter((x) => x !== id);
    mudarPessoas({
      ...pessoasRef.current,
      silenciados: sim ? [...atuais, id] : atuais,
    });
  };
  // RF-39 a RF-41: notificações deste computador.
  function mudarNotificacoes(novo: PreferenciasNotificacoes) {
    notifRef.current = novo;
    setNotif(novo);
    void ponte()
      .config.gravar({ notificacoes: { ...novo, silenciadas: { [servidorUrl]: novo.silenciadas[servidorUrl] ?? [] } } })
      .catch(() => undefined);
    enviarPreferenciasAviso(novo);
  }
  /**
   * celular (RN-1 v2): o que avisa por push fica no servidor (o celular com o app fechado depende disso): mensagens,
   * chamados e as conversas silenciadas dos servidores desta instalação.
   */
  function enviarPreferenciasAviso(n: PreferenciasNotificacoes) {
    const base = separarComunidade(servidorUrl).base;
    const silenciadas = Object.entries(n.silenciadas)
      .filter(([url]) => separarComunidade(url).base === base)
      .flatMap(([, lista]) => lista);
    void api.gravarPreferenciasAviso?.({ mensagens: n.mensagens, chamados: n.chamados !== false, silenciadas }).catch(() => undefined);
  }
  // Ao abrir: o servidor fica com as preferências deste aparelho (as de antes desta versão também valem para o push).
  const enviarPreferenciasAoAbrir = useEffectEvent(() => enviarPreferenciasAviso(notifRef.current));
  useEffect(() => {
    if (recursos.push) enviarPreferenciasAoAbrir();
  }, [recursos.push]);
  const silenciadasAqui = notif.silenciadas[servidorUrl] ?? [];
  const silenciarConversa = (chave: string, sim: boolean) => {
    const atuais = (notifRef.current.silenciadas[servidorUrl] ?? []).filter((c) => c !== chave);
    mudarNotificacoes({ ...notifRef.current, silenciadas: { ...notifRef.current.silenciadas, [servidorUrl]: sim ? [...atuais, chave] : atuais } });
  };
  const avisarEntradaSaida = useEffectEvent((id: number, antes: StatusVisivel | undefined, status: StatusPessoa) => {
    const nome = useLoja.getState().usuarios.find((u) => u.id === id)?.nomeExibicao;
    if (!nome) return;
    const d = decidirAvisoPresenca(antes, status, {
      id,
      euId: useLoja.getState().eu?.id,
      calado: Date.now() - olaEmRef.current < 5000 || useLoja.getState().conexao !== 'conectado',
      som: notifRef.current.entradaSaidaSom && escolhaRef.current !== 'naoIncomodar',
      aviso: notifRef.current.entradaSaidaAviso && escolhaRef.current !== 'naoIncomodar',
      surdo: controlesRef.current.surdo,
    });
    if (!d) return;
    const entrou = d.tipo === 'entrou';
    if (d.som) sonsVozRef.current?.tocar(entrou ? 'servidor-entrou' : 'servidor-saiu');
    if (d.aviso) {
      void ponte()
        .notificacoes.mostrar({
          titulo: nomeServidorRef.current ?? 'ToFalany',
          corpo: `${nome} ${entrou ? 'entrou' : 'saiu'}`,
          chave: `u:${id}`,
          conversaAberta: false,
          // Com o som de entrada/saída desligado, a notificação não toca o som do sistema.
          silencioso: !notifRef.current.entradaSaidaSom,
        })
        .catch(() => undefined);
    }
  });
  function mudarSons(novo: PreferenciasSons) {
    sonsRef.current = novo;
    setPrefSons(novo);
    adiarGravacao({ sons: novo });
  }
  // RF-23: soundboard — tocador local com cache, painel e aviso de quem tocou.
  const tocadorRef = useRef<TocadorSoundboard | null>(null);
  const [soundboardAberto, setSoundboardAberto] = useState(false);
  // Aviso "X tocou Y": o número faz o mesmo texto repetido reiniciar o tempo e ser anunciado de novo.
  const [avisoSom, setAvisoSom] = useState<{ texto: string; n: number } | null>(null);
  /** RN-13: quando posso tocar de novo (vale mesmo fechando o painel). */
  const [liberadoEm, setLiberadoEm] = useState(0);
  useEffect(() => {
    const tocador = criarTocadorSoundboard(servidorUrl);
    tocador.definirSaida(audioRef.current.saidaId);
    tocadorRef.current = tocador;
    return () => {
      tocadorRef.current = null;
      tocador.fechar();
    };
  }, [servidorUrl]);
  useEffect(() => {
    if (!avisoSom) return;
    const t = setTimeout(() => setAvisoSom(null), 4000);
    return () => clearTimeout(t);
  }, [avisoSom]);
  const pararSoundboard = () => tocadorRef.current?.parar();
  // RN-25: ocioso há 10 min (avisado pelo processo principal) → ausente para todos.
  const ausenteRef = useRef(false);
  useEffect(() => {
    const avisar = (ausente: boolean) => {
      ausenteRef.current = ausente;
      conexaoRef.current?.avisarAusente(ausente);
    };
    void ponte()
      .presenca.ausente()
      .then((a) => a && avisar(true))
      .catch(() => undefined);
    return ponte().presenca.aoMudar(avisar);
  }, []);
  // Atividade (jogo, música) detectada pelo processo principal, se a pessoa ligou: vai para o servidor.
  const atividadeRef = useRef<AtividadeDto | null>(null);
  useEffect(() => {
    const ponteAtividade = ponte().atividade;
    if (!ponteAtividade) return;
    const avisar = (a: AtividadeDto | null) => {
      atividadeRef.current = a;
      conexaoRef.current?.avisarAtividade(a);
    };
    void ponteAtividade
      .atual()
      .then(avisar)
      .catch(() => undefined);
    return ponteAtividade.aoMudar(avisar);
  }, []);
  const [prefAtividade, setPrefAtividade] = useState<PreferenciasAtividade>(ATIVIDADE_PADRAO);
  function mudarAtividade(novo: PreferenciasAtividade) {
    setPrefAtividade(novo);
    void ponte()
      .config.gravar({ atividade: novo })
      .catch(() => undefined);
  }
  // RF-15/RF-16: mute e deafen (valem também fora da voz e são aplicados ao entrar) e atalhos globais.
  const [controles, setControlesEstado] = useState({
    mudo: false,
    surdo: false,
    camera: false,
  });
  const controlesRef = useRef(controles);
  const [transmitindo, setTransmitindo] = useState(false);
  /** mover-e-afk: quando a pessoa falou por último (ou entrou na sala). */
  const ultimaFalaRef = useRef(Date.now());
  // RF-26/RF-30: transmissão de tela — seletor, telas dos outros chegando.
  const [seletorTela, setSeletorTela] = useState(false);
  /** celular (RN-11) e chamar-tocando: chamado para a voz recebido (Entrar ou Recusar, com toque). */
  const [chamado, setChamado] = useState<ChamadoVozDto | null>(null);
  /** chamar-tocando (RN-5): o chamado que eu fiz e ainda está tocando ("Chamando <nome>…" com Cancelar). */
  const [chamando, setChamandoEstado] = useState<{ id: string; nome: string } | null>(null);
  const chamandoRef = useRef<{ id: string; nome: string } | null>(null);
  const setChamando = (c: { id: string; nome: string } | null) => {
    chamandoRef.current = c;
    setChamandoEstado(c);
  };
  /** Fins que chegaram antes da resposta do pedido (o servidor pode encerrar antes de o ack chegar). */
  const finsAdiantados = useRef(new Map<string, { motivo: MotivoFimChamado; nome: string }>());
  /** RN-7: avisos de resultado do chamado, que somem sozinhos em 6 s (os de erro com o estilo de erro). */
  const [avisoChamar, setAvisoChamar] = useState<{ texto: string; n: number; erro: boolean } | null>(null);
  const avisarChamar = (texto: string, erro = false) => setAvisoChamar((a) => ({ texto, erro, n: (a?.n ?? 0) + 1 }));
  // Sem o fim do servidor (queda, servidor reiniciado), o "Chamando…" some depois do tempo do chamado; e ao sair da voz.
  useEffect(() => {
    if (!chamando) return undefined;
    const t = setTimeout(() => setChamando(null), CHAMADO_DURACAO_MS + 3000);
    return () => clearTimeout(t);
  }, [chamando]);
  useEffect(() => {
    if (!avisoChamar) return;
    const t = setTimeout(() => setAvisoChamar(null), AVISO_CHAMADO_MS);
    return () => clearTimeout(t);
  }, [avisoChamar]);
  // RN-2, RN-3: o toque repete enquanto o chamado está aberto (respeitando o surdo e a preferência) e, sem resposta,
  // o aviso some no fim do tempo (servidor antigo não manda o tempo: fica até a pessoa fechar).
  const surdoAgora = controles.surdo;
  const tocarChamado = useEffectEvent(() => tocar('chamado'));
  useEffect(() => {
    if (!chamado || !deveTocarChamado(surdoAgora, notifRef.current.chamados)) return undefined;
    return tocarRepetido(() => tocarChamado());
  }, [chamado, surdoAgora]);
  useEffect(() => {
    if (!chamado?.segundos) return undefined;
    const fim = setTimeout(() => setChamado(null), chamado.segundos * 1000);
    return () => clearTimeout(fim);
  }, [chamado]);
  // som-sistema-windows: a porta com o som do sistema chega pela própria janela, logo depois da escolha.
  useEffect(() => escutarPortaSom(), []);
  const [iniciandoTela, setIniciandoTela] = useState(false);
  const iniciandoTelaRef = useRef(false);
  const botaoTelaRef = useRef<HTMLButtonElement>(null);
  /** Fecha o seletor e devolve o foco ao botão que o abriu. */
  const fecharSeletorTela = () => {
    setSeletorTela(false);
    setTimeout(() => botaoTelaRef.current?.focus(), 0);
  };
  const [telasRemotas, setTelasRemotas] = useState<VideoSala[]>([]);
  // RF-25: vídeos das câmeras na sala.
  const [videos, setVideos] = useState<VideoSala[]>([]);
  const cameraPendente = useRef(false);
  async function alternarCamera() {
    // Enquanto a câmera abre (permissão, dispositivo), outro clique não faz nada.
    if (cameraPendente.current) return;
    cameraPendente.current = true;
    try {
      const ligar = !controlesRef.current.camera;
      const ligada = (await salaVozRef.current?.camera(ligar)) ?? false;
      definirControles({ ...controlesRef.current, camera: ligada });
    } finally {
      cameraPendente.current = false;
    }
  }
  /** A sala sempre esvazia os vídeos ao sair (queda, tirado, canal removido, troca): sem o meu, a câmera está desligada. */
  const aoVideos = (lista: VideoSala[]) => {
    setVideos(lista);
    if (!lista.some((v) => v.meu) && controlesRef.current.camera) {
      controlesRef.current = { ...controlesRef.current, camera: false };
      setControlesEstado(controlesRef.current);
    }
  };
  function definirControles(novo: { mudo: boolean; surdo: boolean; camera: boolean }) {
    const antes = controlesRef.current;
    if (minhaVozRef.current !== null && (antes.mudo || antes.surdo) !== (novo.mudo || novo.surdo)) tocar(novo.mudo || novo.surdo ? 'mudo' : 'desmudo');
    controlesRef.current = novo;
    setControlesEstado(novo);
    // Deafen corta também o som do soundboard que estiver tocando.
    if (novo.surdo) pararSoundboard();
    salaVozRef.current?.controlar({ mudo: novo.mudo, surdo: novo.surdo });
    const canal = minhaVozRef.current;
    if (canal !== null) void conexaoRef.current?.pedir('voz:estado', estadoVoz(canal, salaVozRef.current?.sid(), novo));
  }
  const alternarMudo = () => {
    const c = controlesRef.current;
    // mover-e-afk (RN-9): na sala de AFK ninguém fala.
    if (minhaVozRef.current !== null && minhaVozRef.current === useLoja.getState().afk?.canalId) {
      setAvisoVoz('Na sala de AFK ninguém fala. Entre em outra sala para falar.');
      return;
    }
    // Fora da AFK, a escolha da pessoa vale mais que o mudo guardado da AFK (RN-15).
    mudoAntesDaAfkRef.current = null;
    // Desmutar durante o deafen desliga os dois (como o microfone volta, o áudio também).
    definirControles(c.surdo ? { ...c, mudo: false, surdo: false } : { ...c, mudo: !c.mudo });
  };
  /** Teste de som nas configurações: mudo e surdo enquanto ele roda; ao parar, volta o que estava. */
  const antesDoTeste = useRef<{ mudo: boolean; surdo: boolean } | null>(null);
  const testarSom = (testando: boolean) => {
    const c = controlesRef.current;
    if (testando) {
      if (!antesDoTeste.current) antesDoTeste.current = { mudo: c.mudo, surdo: c.surdo };
      definirControles({ ...c, mudo: true, surdo: true });
    } else if (antesDoTeste.current) {
      const antes = antesDoTeste.current;
      antesDoTeste.current = null;
      definirControles({ ...c, ...antes });
    }
  };
  const alternarSurdo = () => {
    const c = controlesRef.current;
    definirControles({ ...c, surdo: !c.surdo });
  };
  /** mover-e-afk: a troca pedida pelo servidor (o ouvinte do tempo real é registrado uma vez). */
  const entrarVozMovido = useEffectEvent((canalId: number, aviso: string) => void entrarVoz(canalId, undefined, aviso));
  const aoAtalho = useEffectEvent(({ acao, pressionado }: { acao: AcaoAtalho; pressionado: boolean }) => {
    // Voz em outro servidor: quem responde ao atalho é a tela de lá.
    if (vozEmOutroRef.current && minhaVozRef.current === null) return;
    if (acao === 'ptt') salaVozRef.current?.controlar({ ptt: pressionado });
    else if (pressionado && acao === 'mudo') alternarMudo();
    else if (pressionado && acao === 'surdo') alternarSurdo();
  });
  useEffect(() => ponte().atalhos?.aoEvento((e) => aoAtalho(e)), []);
  const pausarAtalhos = (sim: boolean) =>
    void ponte()
      .atalhos?.pausar(sim)
      .catch(() => undefined);
  /** atalhos-de-sons: atalhos dos sons (do servidor, por servidor; de "Meus sons", em todos). */
  const [atalhosSons, setAtalhosSons] = useState<AtalhosSons>(ATALHOS_SONS_PADRAO);
  function mudarAtalhosSons(novos: AtalhosSons) {
    setAtalhosSons(novos);
    void ponte()
      .config.gravar({ atalhosSons: novos })
      .then((c) => setAtalhosSons(c.atalhosSons ?? ATALHOS_SONS_PADRAO))
      .catch(() => undefined);
  }
  /**
   * atalhos-de-sons (RF-2, RN-3, RN-5): combinação apertada. Só a tela que está na voz toca; lê a configuração na hora
   * (a troca pode ter sido feita na tela de outro servidor). Fora da voz, no intervalo, som apagado: nada, sem aviso.
   */
  const aoAtalhoSom = useEffectEvent((chave: string) => {
    if (minhaVozRef.current === null || Date.now() < liberadoEm) return;
    void ponte()
      .config.ler()
      .then((c) => {
        const atuais = c.atalhosSons ?? ATALHOS_SONS_PADRAO;
        const alvo = resolverAtalhoSom(atuais, servidorUrl, chave);
        if (!alvo || minhaVozRef.current === null) return;
        const existe = 'somId' in alvo ? sons.some((s) => s.id === alvo.somId) : audiosLoja.some((a) => a.id === alvo.audioId);
        if (!existe) {
          // RN-5: som apagado (ou que saiu de "Meus sons") perde o atalho.
          const limpos = limparOrfaos(atuais, servidorUrl, sons.map((s) => s.id), pontos?.audiosIds !== undefined ? audiosLoja.map((a) => a.id) : null);
          if (limpos !== atuais) mudarAtalhosSons(limpos);
          return;
        }
        void ('somId' in alvo ? tocarSom(alvo.somId) : tocarAudio(alvo.audioId)).catch(() => undefined);
      })
      .catch(() => undefined);
  });
  useEffect(() => ponte().atalhos?.aoSom?.((chave) => aoAtalhoSom(chave)), []);
  /** RF-3: o texto do atalho de cada som, para o soundboard. */
  const atalhoDoSom = (alvo: { somId: number } | { audioId: number }) => {
    const a = 'somId' in alvo ? atalhosSons.porServidor[servidorUrl]?.[alvo.somId] : atalhosSons.globais[alvo.audioId];
    return a ? textoAtalho(a) : null;
  };

  function mudarAtalhos(novos: Atalhos) {
    setAtalhos(novos);
    void ponte()
      .config.gravar({ atalhos: novos })
      .then((c) => setAtalhos(c.atalhos))
      .catch(() => undefined);
  }

  function mudarAudio(novo: PreferenciasAudio) {
    audioRef.current = novo;
    setAudio(novo);
    // Arrastar o slider gera dezenas de mudanças: grava no disco só quando para.
    adiarGravacao({ audio: novo });
    sonsVozRef.current?.definirSaida(novo.saidaId);
    tocadorRef.current?.definirSaida(novo.saidaId);
    return salaVozRef.current?.aplicarAudio(novo).catch(() => undefined);
  }
  const setMinhaVoz = (id: number | null) => {
    minhaVozRef.current = id;
    setMinhaVozEstado(id);
  };

  const criandoSalaRef = useRef<Promise<SalaVoz | null> | null>(null);
  const montadoRef = useRef(true);
  /** Cria a sala na primeira vez que for preciso (carrega o módulo de voz sob demanda). */
  function obterSala(): Promise<SalaVoz | null> {
    if (salaVozRef.current) return Promise.resolve(salaVozRef.current);
    criandoSalaRef.current ??= import('../servicos/voz').then(({ criarSalaVoz }) => {
      if (!montadoRef.current) return null;
      const sala = criarSalaVoz({
        aoFalando: acoes.definirFalando,
        aoCaiu: () => {
          if (minhaVozRef.current !== null) tocar('sair');
          minhaVozRef.current = null;
          setMinhaVozEstado(null);
          setAvisoVoz('Você saiu da voz: a conexão de mídia caiu ou você entrou em outro computador.');
          void conexaoRef.current?.pedir('voz:estado', estadoVoz(null));
        },
        // Na sala de AFK o microfone não sai de propósito: o aviso de "só para ouvir" não aparece.
        aoAviso: (texto) => {
          const afk = useLoja.getState().afk?.canalId;
          if (afk !== undefined && (minhaVozRef.current === afk || entrandoRef.current === afk) && avisoDaAfk(texto)) return;
          setAvisoVoz(texto);
        },
        aoTransmitindo: (aberto: boolean) => {
          // mover-e-afk: falar conta como atividade (não vai para a AFK).
          if (aberto) ultimaFalaRef.current = Date.now();
          setTransmitindo(aberto);
        },
        aoVideos: (lista) => aoVideos(lista),
        aoTelas: setTelasRemotas,
        aoReconectando: (r) => {
          setReconectandoVoz(r);
          // Reconexão completa troca a sessão de mídia (sid): o servidor precisa da nova para reconhecer a saída certa.
          const canal = minhaVozRef.current;
          if (!r && canal !== null) void conexaoRef.current?.pedir('voz:estado', estadoVoz(canal, salaVozRef.current?.sid(), controlesRef.current));
        },
        aoMinhaTelaParou: () => {
          const canal = minhaVozRef.current;
          if (canal !== null) void conexaoRef.current?.pedir('tela:parar', { canalVozId: canal });
        },
        // som-sistema-windows (RN-7): o som da transmissão parou (por qualquer caminho): desliga a captura no principal.
        aoSomTelaParou: () =>
          void ponte()
            .captura?.pararSom()
            .catch(() => undefined),
      });
      sala.definirPessoas(pessoasRef.current);
      sala.controlar({ mudo: controlesRef.current.mudo, surdo: controlesRef.current.surdo });
      salaVozRef.current = sala;
      return sala;
    });
    return criandoSalaRef.current;
  }

  useEffect(() => {
    montadoRef.current = true;
    const sonsVoz = criarSonsVoz();
    sonsVoz.definirSaida(audioRef.current.saidaId);
    sonsVozRef.current = sonsVoz;
    return () => {
      montadoRef.current = false;
      const sala = salaVozRef.current;
      salaVozRef.current = null;
      criandoSalaRef.current = null;
      minhaVozRef.current = null;
      sonsVozRef.current = null;
      sonsVoz.fechar();
      void sala?.destruir();
    };
  }, [acoes]);

  useEffect(() => {
    /** RF-12: conta como não lida ou marca como lida, e pede a notificação (o processo principal decide pelo foco). */
    function avisarMensagemNova(m: MensagemDto) {
      const estado = useLoja.getState();
      if (!estado.eu) return;
      // Escondida: as diretas são da conta (a tela visível já recebe e avisa).
      if (ocultaRef.current && m.dmId != null) return;
      const d = decidirMensagemNova(m, {
        euId: estado.eu.id,
        chaveAberta: chaveAbertaRef.current,
        focado: document.hasFocus(),
        usuarios: estado.usuarios,
        canais: estado.canais,
        notificar: notifRef.current.mensagens,
        silenciadas: notifRef.current.silenciadas[servidorUrl] ?? [],
        naoIncomodar: escolhaRef.current === 'naoIncomodar',
      });
      if (!d) return;
      if (d.acao === 'lido') conexaoRef.current?.avisarLido(destinoDe(d.chave), m.id);
      else acoes.contarNaoLida(d.chave, m.id);
      if (d.notificacao)
        void ponte()
          .notificacoes.mostrar(d.notificacao)
          .catch(() => undefined);
    }

    const conexao = conectarTempoReal(servidorUrl, token, {
      aoEstado: acoes.definirConexao,
      aoOla: (ola) => {
        olaEmRef.current = Date.now();
        acoes.aplicarOla(ola);
        // R-8: tema da loja em uso neste computador, mas esta conta não o tem (outra conta ou instalação): volta ao
        // neon. Só a tela visível decide (a escondida, que mantém a voz de outro servidor, não mexe no tema).
        if (!ocultaRef.current && !temaPermitido(temaRef.current, ola.loja)) mudarTema('neon');
        setMeuCastigo(ola.meuCastigo ?? null);
        // Reconectou com a voz ligada: a presença volta para todos.
        const canal = minhaVozRef.current;
        if (canal === null) return;
        void conexaoRef.current?.pedir('voz:estado', estadoVoz(canal, salaVozRef.current?.sid(), controlesRef.current)).then((r) => {
          // RN-10: a trava acompanha a transmissão de verdade — retoma se ainda transmito; libera se não.
          if (r.ok && minhaVozRef.current === canal) {
            const transmitindo = salaVozRef.current?.transmitindoTela() ?? false;
            const travaMinha = ola.transmissoes?.some((x) => x.canalVozId === canal && x.usuarioId === ola.eu.id);
            if (transmitindo)
              void conexaoRef.current?.pedir('tela:pedir', { canalVozId: canal, qualidade: qualidadeAtualRef.current }).then((t) => {
                if (!t.ok) void salaVozRef.current?.pararTela();
              });
            else if (travaMinha) void conexaoRef.current?.pedir('tela:parar', { canalVozId: canal });
          }
          // O canal sumiu durante a queda (ou o servidor recusou): sai da mídia também.
          if (r.ok || minhaVozRef.current !== canal) return;
          minhaVozRef.current = null;
          setMinhaVozEstado(null);
          setAvisoVoz(r.erro);
          void salaVozRef.current?.sair();
        });
      },
      aoUsuarioCriado: acoes.adicionarUsuario,
      aoConhecidoAtualizado: acoes.atualizarConhecido,
      aoUsuarioAtualizado: (u) => {
        acoes.atualizarUsuario(u);
        // Perdeu a permissão: as telas de administração somem sozinhas (podeVer).
        if (u.id === useLoja.getState().eu?.id) {
          const minhas = permissoesDe(u, useLoja.getState().funcoes);
          // RN-17: transmitindo numa qualidade que o cargo não libera mais — para (o servidor também libera).
          // Os vales da loja também cobrem; transmissão que começou por um vale segue até parar, mesmo com ele vencido
          // (RN-15: este aviso chega em qualquer mudança do meu perfil, não só do cargo).
          if (
            salaVozRef.current?.transmitindoTela() &&
            !telaPorValeRef.current &&
            !qualidadesPermitidas(u.cargo, minhas, valesDe(useLoja.getState().pontos)).includes(qualidadeAtualRef.current)
          ) {
            void salaVozRef.current.pararTela();
            setAvisoVoz('Sua transmissão parou: seu cargo não libera mais essa qualidade.');
          }
        }
      },
      aoUsuarioRemovido: acoes.removerUsuario,
      aoFuncoes: acoes.definirFuncoes,
      aoConviteAtualizado: (link) => {
        acoes.definirLinkConvite(link);
        setCopiado(null);
      },
      aoCanalCriado: acoes.salvarCanal,
      aoCanalRenomeado: acoes.salvarCanal,
      aoCanaisReordenados: acoes.aplicarOrdemCanais,
      aoCanalRemovido: (id) => {
        acoes.removerCanal(id);
        if (entrandoRef.current === id) void salaVozRef.current?.sair();
        if (minhaVozRef.current === id) {
          minhaVozRef.current = null;
          setMinhaVozEstado(null);
          setAvisoVoz('O canal de voz foi removido.');
          void salaVozRef.current?.sair();
        }
      },
      aoMensagemNova: (m) => {
        acoes.adicionarMensagem(m);
        avisarMensagemNova(m);
      },
      aoMensagemEditada: acoes.atualizarMensagem,
      aoReacoes: acoes.aplicarReacoes,
      // Lista já carregada daquela conversa: recarrega (a mensagem fixada pode não estar no histórico).
      aoFixadas: (chave) => {
        if (useLoja.getState().fixadas[chave]) void carregarFixadasRef.current(chave);
      },
      aoMensagemApagada: (id, chave) => {
        acoes.removerMensagem(id, chave);
        if (chave) acoes.descontarApagada(chave, id);
      },
      aoDigitando: (chave, usuarioId) => acoes.registrarDigitando(chave, usuarioId, Date.now() + DIGITANDO_DURACAO_MS),
      aoDmAtualizada: acoes.salvarDm,
      aoLidoAtualizado: acoes.aplicarLeitura,
      aoSonsAtualizados: (lista) => {
        acoes.definirSons(lista);
        tocadorRef.current?.esquecer(lista);
        // atalhos-de-sons (RN-5): som apagado pelo administrador perde o atalho.
        void ponte()
          .config.ler()
          .then((c) => {
            const atuais = c.atalhosSons ?? ATALHOS_SONS_PADRAO;
            const limpos = limparOrfaos(atuais, servidorUrl, lista.map((s) => s.id), null);
            if (limpos !== atuais) mudarAtalhosSons(limpos);
          })
          .catch(() => undefined);
      },
      aoVozEstados: (estados) => {
        // RF-21: alguém entrou ou saiu do canal em que estou.
        const meu = minhaVozRef.current;
        const euId = useLoja.getState().eu?.id;
        if (meu !== null) {
          const ali = (lista: typeof estados) => new Set(lista.filter((e) => e.canalVozId === meu && e.usuarioId !== euId).map((e) => e.usuarioId));
          const antes = ali(useLoja.getState().voz);
          const agora = ali(estados);
          if ([...agora].some((id) => !antes.has(id))) tocar('entrar');
          else if ([...antes].some((id) => !agora.has(id))) tocar('sair');
        }
        acoes.definirVoz(estados);
      },
      // video-teatro-cameras-e-sons (RN-8): sons da transmissão, pela diferença entre antes e depois.
      aoTelaIniciada: (t) => {
        const eu = useLoja.getState().eu?.id;
        if (eu !== undefined) tocarDaTransmissao(somAoAbrir(t, eu, minhaVozRef.current));
        acoes.iniciarTransmissao(t);
      },
      aoTelaParada: (canalVozId, usuarioId) => {
        const eu = useLoja.getState().eu?.id;
        if (eu !== undefined) tocarDaTransmissao(somAoFechar(useLoja.getState().transmissoes, canalVozId, usuarioId, eu, minhaVozRef.current));
        acoes.pararTransmissao(canalVozId, usuarioId);
      },
      aoServidorAtualizado: acoes.servidorAtualizado,
      aoAtividade: acoes.definirAtividade,
      aoTelaEspectadores: (canalVozId, usuarioId, espectadores) => {
        const eu = useLoja.getState().eu?.id;
        const antes = useLoja.getState().transmissoes.find((t) => t.canalVozId === canalVozId && t.usuarioId === usuarioId);
        if (eu !== undefined)
          for (const { som, quem } of sonsAoMudarEspectadores(antes, espectadores, eu)) {
            if (filtroSonsTela.current(`${usuarioId}:${quem}`)) tocarDaTransmissao([som]);
          }
        acoes.espectadoresDaTransmissao(canalVozId, usuarioId, espectadores);
      },
      aoMusica: acoes.definirMusica,
      aoAmizades: acoes.definirAmizades,
      aoLoja: acoes.definirPontos,
      aoRoubado: (p) => setAvisoRoubo((a) => ({ texto: textoRoubado(p), n: (a?.n ?? 0) + 1 })),
      aoAudiosLoja: acoes.definirAudiosLoja,
      aoEnvioDecidido: acoes.receberAvisoEnvio,
      aoEnviosPendentes: acoes.definirEnviosPendentes,
      // audios-na-loja (RF-5): áudio comprado tocado no meu canal; o áudio vem do servidor (posso não ter).
      aoAudioTocado: ({ audio, porUsuarioId, canalVozId }) => {
        if (minhaVozRef.current !== canalVozId) return;
        const quem = useLoja.getState().usuarios.find((u) => u.id === porUsuarioId)?.nomeExibicao ?? 'Alguém';
        setAvisoSom((a) => ({ texto: `${quem} tocou ${audio.nome}`, n: (a?.n ?? 0) + 1 }));
        if (controlesRef.current.surdo) return;
        void tocadorRef.current?.tocar(audio, sonsRef.current.soundboard).then((tocou) => {
          if (tocou) document.documentElement.dataset.somSoundboard = `audio-${audio.id}:${Date.now()}`;
        });
      },
      aoPresenca: (id, status) => {
        // RF-41: alguém entrou ou saiu do servidor.
        avisarEntradaSaida(id, useLoja.getState().presencas[id], status);
        acoes.definirPresenca(id, status);
      },
      aoSomTocado: ({ somId, porUsuarioId, canalVozId }) => {
        const estado = useLoja.getState();
        const som = estado.sons.find((x) => x.id === somId);
        if (!som) return;
        const quem = estado.usuarios.find((u) => u.id === porUsuarioId)?.nomeExibicao ?? 'Alguém';
        // Chegou depois de eu sair (ou trocar) de canal: ignora.
        if (minhaVozRef.current !== canalVozId) return;
        setAvisoSom((a) => ({ texto: `${quem} tocou ${som.nome}`, n: (a?.n ?? 0) + 1 }));
        // Deafen não ouve (RN-12); volume 0 não ouve (RF-24).
        if (controlesRef.current.surdo) return;
        void tocadorRef.current?.tocar(som, sonsRef.current.soundboard).then((tocou) => {
          // Marca para os testes de ponta a ponta (e para depurar) que o som saiu de fato.
          if (tocou) document.documentElement.dataset.somSoundboard = `${somId}:${Date.now()}`;
        });
      },
      // mover-e-afk (RF-3): alguém moveu você — o app troca de sala sozinho (o servidor confere tudo antes).
      // celular (RN-11): alguém na voz me chamou: aviso com "Entrar" e, se a janela não estiver à vista, notificação.
      aoVozChamado: (p) => {
        if (minhaVozRef.current === p.canalVozId) return;
        setChamado(p);
        if (notifRef.current.chamados === false) return;
        void ponte()
          .notificacoes.mostrar({ titulo: `${p.porNome} está te chamando`, corpo: `Sala ${p.canalNome}`, chave: `u:${p.porId}`, conversaAberta: false })
          .catch(() => undefined);
      },
      // chamar-tocando (RF-4): o chamado acabou; quem chamou vê se foi recusado ou não atendido.
      aoVozChamadoFim: ({ id, motivo, nome }) => {
        setChamado((c) => (c?.id === id ? null : c));
        if (chamandoRef.current?.id !== id) {
          // Fim antes da resposta do pedido: guarda para quando ela chegar.
          finsAdiantados.current.set(id, { motivo, nome });
          return;
        }
        setChamando(null);
        const texto = textoFimChamado(motivo, nome);
        if (texto) avisarChamar(texto);
      },
      aoVozMovido: ({ canalVozId, canalNome, porNome }) => {
        if (minhaVozRef.current === null && entrandoRef.current === null) return;
        const aviso = `${porNome} moveu você para ${canalNome}.`;
        setAvisoVoz(aviso);
        entrarVozMovido(canalVozId, aviso);
      },
      aoVozDesconectado: ({ porNome }) => {
        if (minhaVozRef.current !== null) tocar('sair');
        minhaVozRef.current = null;
        setMinhaVozEstado(null);
        mudoAntesDaAfkRef.current = null;
        trocaPendenteRef.current = null;
        setAvisoVoz(`${porNome} desconectou você da chamada.`);
        void salaVozRef.current?.sair();
        void ponte()
          .captura?.pararSom?.()
          .catch(() => undefined);
      },
      aoVozTirado: (motivo) => {
        if (minhaVozRef.current !== null) tocar('sair');
        minhaVozRef.current = null;
        mudoAntesDaAfkRef.current = null;
        trocaPendenteRef.current = null;
        setMinhaVozEstado(null);
        setAvisoVoz(motivo === 'castigo' ? 'Você foi posto de castigo e saiu da voz.' : 'Você entrou na voz por outro computador; aqui a voz foi desligada.');
        void salaVozRef.current?.sair();
      },
      aoRevogada: (motivo, detalhe) => aoSessaoRevogada(motivo, detalhe, servidorUrl),
      aoCastigo: setMeuCastigo,
    });
    conexaoRef.current = conexao;
    conexao.avisarAtividade(atividadeRef.current);
    conexao.escolherStatus(escolhaRef.current);
    return () => {
      conexaoRef.current = null;
      conexao.desconectar();
      acoes.limpar();
    };
  }, [servidorUrl, token, acoes, aoSessaoRevogada, useLoja]);

  // A voz daqui (para o App manter esta tela viva enquanto a pessoa olha outro servidor).
  const nomeCanalVoz = minhaVoz === null ? null : (canais.find((c) => c.id === minhaVoz)?.nome ?? 'voz');
  useEffect(() => {
    aoVoz?.(nomeCanalVoz === null ? null : { canal: nomeCanalVoz, servidor: nomeServidor ?? servidorUrl });
  }, [nomeCanalVoz, nomeServidor, servidorUrl, aoVoz]);

  // Backlog v2, item 7: o nome (e a imagem) do servidor vão para a coluna de servidores.
  useEffect(() => {
    if (nomeServidor) aoNomeServidor?.(nomeServidor, iconeServidor ? `${separarComunidade(servidorUrl).base}${iconeServidor}` : null);
  }, [nomeServidor, iconeServidor, servidorUrl, aoNomeServidor]);
  const usuario = eu ?? usuarioInicial;
  const pessoas = useMemo(() => [...usuarios, ...conhecidos.filter((c) => !usuarios.some((u) => u.id === c.id))], [usuarios, conhecidos]);
  /** Conversa escolhida (canal ou DM), para os botões do topo dela. */
  const chaveConversa: Chave | null = dmAtiva !== null ? chaveDm(dmAtiva) : canalAtivo !== null ? chaveCanal(canalAtivo) : null;
  // celular (T5): escolher uma conversa fecha a gaveta (a conversa fica à vista).
  const [conversaDaGaveta, setConversaDaGaveta] = useState(chaveConversa);
  if (conversaDaGaveta !== chaveConversa) {
    setConversaDaGaveta(chaveConversa);
    if (gaveta) setGaveta(null);
  }
  const barraVisao = (
    <span className="barra-visao" role="group" aria-label="Mostrar ou ocultar">
      {recursos.busca && chaveConversa && (
        <form
          className="campo-busca"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            setBuscaPedida((b) => ({ termo: termoBusca, vez: b.vez + 1 }));
            setPainelDireito('busca');
          }}
        >
          <input
            type="search"
            aria-label="Buscar mensagens"
            placeholder="Buscar"
            value={termoBusca}
            maxLength={100}
            onChange={(e) => setTermoBusca(e.target.value)}
          />
        </form>
      )}
      {recursos.fixar && chaveConversa && (
        <button
          type="button"
          className="icone"
          aria-pressed={painelDireito === 'fixadas'}
          aria-label="Mensagens fixadas"
          title="Mensagens fixadas"
          onClick={() => setPainelDireito((p) => (p === 'fixadas' ? 'membros' : 'fixadas'))}
        >
          📌
        </button>
      )}
      {videos.length > 0 && (
        <button
          type="button"
          className="icone"
          aria-pressed={!ocultos.cameras}
          aria-label="Mostrar câmeras"
          title="Câmeras"
          onClick={() => alternarParte('cameras')}
        >
          <Icone nome="camera" />
        </button>
      )}
      <button
        type="button"
        className="icone"
        aria-pressed={!ocultos.membros}
        aria-label="Mostrar membros"
        title="Membros (Ctrl+M)"
        onClick={() => alternarVisao('membros')}
      >
        <Icone nome="pessoas" />
      </button>
    </span>
  );
  // Com a barra de canais escondida, o botão de trazê-la fica à esquerda, no topo da conversa.
  const mostrarCanais = ocultos.canais || estreito ? (
    <button
      type="button"
      className="icone mostrar-canais"
      aria-label="Mostrar canais"
      title="Mostrar a barra de canais (Ctrl+B)"
      onClick={() => alternarVisao('canais')}
    >
      <Icone nome="painelEsquerdoAbrir" />
    </button>
  ) : null;
  const nomesDeIds = (ids: number[] | undefined) => (ids ?? []).map((id) => usuarios.find((u) => u.id === id)?.nomeExibicao ?? 'Alguém');
  const minhaTela = minhaVoz !== null && transmissoes.some((t) => t.canalVozId === minhaVoz && t.usuarioId === usuario.id);
  const faixaPrevia = minhaTela ? previaMinhaTela : undefined;
  // Lista de membros por cargo (mais permissões primeiro) e nome; os offline no fim.
  // Com o fundo de cada linha já calculado (mini perfil, CA-14).
  const membrosPorStatus = useMemo(
    () =>
      ordenarMembros(usuarios, presencas, funcoes).map((item) =>
        'grupo' in item ? item : { ...item, fundo: fundoDaLinha(item.u.fundo, item.u.cor, servidorUrl) },
      ),
    [usuarios, presencas, funcoes, servidorUrl],
  );
  const api = useMemo(() => criarApi(servidorUrl, token), [servidorUrl, token]);
  const apiPrincipal = useMemo(() => criarApi(separarComunidade(servidorUrl).base, token), [servidorUrl, token]);
  // Backlog v2, item 10b: prévias de links, guardadas enquanto a tela estiver aberta.
  const buscarPrevia = useMemo(() => criarBuscaPrevia((url) => api.previa(url)), [api]);
  const idCartao = cartao?.usuarioId;
  const carregarPerfil = useMemo(() => (idCartao === undefined ? undefined : () => api.perfilDe(idCartao)), [api, idCartao]);
  // Busca de GIF: só com a chave no servidor (sem ela, nem o botão aparece nem a Klipy é liberada). Relida a cada
  // (re)conexão: o administrador pode ter ligado ou desligado a busca. A liberação vem antes do botão e dos GIFs.
  const [configGif, setConfigGif] = useState<GifConfig | undefined>(undefined);
  const klipy = useMemo(() => (configGif ? criarKlipy(configGif) : undefined), [configGif]);
  useEffect(() => {
    if (conexao !== 'conectado') return;
    let vivo = true;
    void (async () => {
      // Falha passageira (servidor reiniciando, rede caindo): mantém o estado de antes. Só o 204 desliga.
      let c: GifConfig | undefined;
      try {
        c = await api.configGif();
      } catch {
        return;
      }
      if (!vivo) return;
      await ponte()
        .rede.gif(servidorUrl, !!c)
        .catch(() => undefined);
      if (vivo) setConfigGif(c);
    })();
    return () => {
      vivo = false;
    };
  }, [api, servidorUrl, conexao]);
  // Saiu da tela (conta, servidor): a Klipy deixa de valer para este servidor.
  useEffect(
    () => () => {
      void ponte()
        .rede.gif(servidorUrl, false)
        .catch(() => undefined);
    },
    [servidorUrl],
  );
  const ehAdmin = usuario.cargo === 'admin';
  // Backlog v2, item 10c: o que o cargo personalizado libera (administrador: tudo).
  // O castigo acaba sozinho: na hora marcada as permissões voltam (e o aviso some).
  const [fimDoCastigo, setFimDoCastigo] = useState(0);
  const castigoAte = Math.max(usuario.castigoAte ?? 0, meuCastigo?.ate ?? 0);
  useEffect(() => {
    if (!castigoAte || castigoAte <= Date.now()) return;
    const t = setTimeout(() => setFimDoCastigo(Date.now()), Math.min(castigoAte - Date.now() + 250, 2_147_000_000));
    return () => clearTimeout(t);
  }, [castigoAte]);
  const deCastigo = castigoAte > Math.max(fimDoCastigo, Date.now() - 1) && castigoAte > Date.now();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const permissoes = useMemo(() => permissoesDe(usuario, funcoes), [usuario, funcoes, fimDoCastigo]);
  /** Na lista de membros só aparece o cargo mais alto: administrador esconde o cargo personalizado. */
  const cargoVisivel = (u: UsuarioDto) => (u.cargo === 'admin' ? undefined : funcoes.find((f) => f.id === u.funcaoId));
  // No principal, o administrador dele já é o da instalação, sem esperar a conferência do App (que pode falhar).
  const ehAdminDaInstalacao = adminDaInstalacao || (ehAdmin && servidorId === 1);
  /** relatar-bugs-e-melhorias: o servidor só manda o contador para quem decide (o dono); os outros, inclusive administradores, mandam envios. */
  const decideEnvios = !!recursos.envios && enviosPendentes !== null;
  const mandaEnvios = !!recursos.envios && !decideEnvios;
  const podeVer = (v: Vista) =>
    v === 'toouvini' || v === 'audios-loja'
      ? ehAdminDaInstalacao
      : v === 'envios'
        ? decideEnvios
      : v === 'relatar'
        ? mandaEnvios
      : v === 'loja'
        ? pontos !== null
        : v === 'membros'
          ? ehAdmin
          : v === 'auditoria'
            ? permissoes.has('ver_auditoria')
            : v === 'convite'
              ? permissoes.has('gerenciar_convite')
              : v === 'sons'
                ? permissoes.has('gerenciar_sons')
                : true;
  const vistaAtual: Vista = !podeVer(vista) ? 'canal' : vista;
  const chaveAvisoEnvio = (id: number) => `${separarComunidade(servidorUrl).base}:${usuario.id}:${id}`;
  const avisosAbertos = avisosEnvios.filter((a) => !avisosFechados.has(chaveAvisoEnvio(a.id)));
  const avisoEnvio = avisosAbertos[0];

  /** Conversa na tela agora (null em perfil/administração). */
  const chaveAberta: Chave | null =
    oculta || vistaAtual !== 'canal' ? null : dmAtiva !== null ? chaveDm(dmAtiva) : canalAtivo !== null ? chaveCanal(canalAtivo) : null;
  useEffect(() => {
    chaveAbertaRef.current = chaveAberta;
  }, [chaveAberta]);

  // Conversa aberta com a janela em foco: zera o contador e marca como lida até a última mensagem.
  const ultimoIdAberta = useLoja((s) => (chaveAberta ? s.historicos[chaveAberta]?.mensagens.at(-1)?.id : undefined));
  useEffect(() => {
    if (!chaveAberta) return;
    const marcar = () => {
      if (!document.hasFocus()) return;
      // Só zera quando há o que marcar (histórico carregado); senão o contador voltaria na reconexão.
      const id = useLoja.getState().historicos[chaveAberta]?.mensagens.at(-1)?.id;
      if (!id) return;
      acoes.zerarNaoLidas(chaveAberta);
      conexaoRef.current?.avisarLido(destinoDe(chaveAberta), id);
    };
    marcar();
    window.addEventListener('focus', marcar);
    return () => window.removeEventListener('focus', marcar);
  }, [chaveAberta, ultimoIdAberta, acoes, useLoja]);

  // Clique na notificação do sistema: abre a conversa.
  useEffect(
    () =>
      ponte().notificacoes.aoClicar((chave) => {
        if (ocultaRef.current) return;
        const [tipo, id] = chave.split(':');
        // Aviso sobre uma pessoa (entrou/saiu): só traz a janela, sem trocar de tela.
        if (tipo === 'u') return;
        if (tipo === 'c') {
          acoes.abrirCanal(Number(id));
          setAbaBarra('canais');
        } else if (tipo === 'd') {
          acoes.abrirDm(Number(id));
          setAbaBarra('diretas');
        }
        setVista('canal');
      }),
    [acoes],
  );

  /** Ação em tempo real; devolve a mensagem de erro (ou null) e aplica o resultado na hora. */
  /** mover-e-afk: pede ao servidor para mover alguém (o erro aparece no aviso da voz). */
  const moverPessoa = async (usuarioId: number, canalVozId: number) => {
    const falha = await pedir(
      (c) => c.pedir('voz:mover', { usuarioId, canalVozId }),
      () => undefined,
    );
    if (falha) setAvisoVoz(falha);
  };
  /** chat-fixar-e-buscar: lista de fixadas da conversa (guardada por conversa na loja). */
  const carregarFixadas = async (chave: Chave) => {
    const [tipo, id] = [chave[0], Number(chave.slice(2))];
    try {
      const r = tipo === 'c' ? await api.fixadasCanal(id) : await api.fixadasDm(id);
      acoes.receberFixadas(chave, r.fixadas);
      setErroFixadas(null);
    } catch (e) {
      setErroFixadas(e instanceof ErroApiCliente ? e.message : 'Não foi possível carregar as fixadas.');
    }
  };
  const carregarFixadasRef = useRef(carregarFixadas);
  carregarFixadasRef.current = carregarFixadas;
  // Abrir uma conversa carrega as fixadas dela (o menu da mensagem mostra "Fixar" ou "Desafixar").
  useEffect(() => {
    if (recursos.fixar && chaveAberta && !useLoja.getState().fixadas[chaveAberta]) void carregarFixadasRef.current(chaveAberta);
  }, [recursos.fixar, chaveAberta, useLoja]);
  const fixarMensagem = (id: number, fixar: boolean) =>
    pedir(
      (c) => c.pedir(fixar ? 'mensagem:fixar' : 'mensagem:desafixar', { id }),
      () => undefined,
    );
  const fixadasAbertas = useLoja((s) => (chaveAberta ? s.fixadas[chaveAberta] : undefined));

  async function pedir<T>(fn: (c: ConexaoTempoReal) => Promise<{ ok: true; valor: T } | { ok: false; erro: string }>, aplicar: (v: T) => void) {
    const c = conexaoRef.current;
    if (!c) return 'Sem conexão com o servidor.';
    const r = await fn(c);
    if (!r.ok) return r.erro;
    aplicar(r.valor);
    return null;
  }

  const criarCanal = (tipo: TipoCanal, nome: string) =>
    pedir(
      (c) => c.pedir('canal:criar', { tipo, nome }),
      (canal) => {
        acoes.salvarCanal(canal);
        if (canal.tipo === 'texto') {
          acoes.abrirCanal(canal.id);
          setVista('canal');
        }
      },
    );
  const renomearCanal = (id: number, nome: string) => pedir((c) => c.pedir('canal:renomear', { id, nome }), acoes.salvarCanal);
  /** reordenar-canais (RF-1, RF-2): a resposta já traz a lista do tipo na ordem nova. */
  const moverCanal = (id: number, posicao: number) =>
    pedir(
      (c) => c.pedir('canal:mover', { id, posicao }),
      (lista) => lista[0] && acoes.aplicarOrdemCanais(lista[0].tipo, lista),
    );
  const enviarMensagem = (destino: Destino, texto: string, anexos: string[], opcoes?: OpcoesEnvio) =>
    pedir((c) => c.pedir('mensagem:enviar', { destino, texto, anexos, ...opcoes }), acoes.adicionarMensagem);
  /** Backlog v2, item 14: /tocar, /pular e /parar no chat viram comando do bot (não vão como mensagem). */
  // A busca no YouTube leva alguns segundos na VPS: o comando espera até 60 s.
  const comandoMusica = (comando: ComandoMusica) => pedir((c) => c.pedir('musica:comando', comando, 60_000), acoes.definirMusica);
  // /queue só abre a fila no painel (não vai ao servidor).
  const [filaMusicaAberta, setFilaMusicaAberta] = useState(false);
  const enviarNoCanal = (canalId: number, texto: string, anexos: string[], opcoes?: OpcoesEnvio) => {
    const comando = podeSerComando(anexos, opcoes) ? lerComandoMusica(texto) : undefined;
    if (!comando) return enviarMensagem({ canalId }, texto, anexos, opcoes);
    if ('erro' in comando) return Promise.resolve(comando.erro);
    if (comando.comando === 'fila') {
      if (minhaVoz === null) return Promise.resolve('Entre num canal de voz para ver a fila do ToOuvini.');
      setFilaMusicaAberta(true);
      return Promise.resolve(null);
    }
    return comandoMusica(comando);
  };
  /** RF-12a: abre a DM com alguém da lista de membros. */
  const conversarCom = (usuarioId: number) =>
    void pedir(
      (c) => c.pedir('dm:abrir', { usuarioId }),
      (dm) => {
        acoes.salvarDm(dm);
        acoes.abrirDm(dm.id);
        setAbaBarra('diretas');
        setVista('canal');
      },
    );
  /** qualidade-de-vida, RF-2 e RF-3: convidar alguém para um servidor (a lista e o envio são do servidor). */
  const conviteDe = (usuarioId: number) =>
    usuarioId === usuario.id
      ? undefined
      : {
          carregar: () => api.convidaveis(usuarioId),
          // Erro da API vira o texto mostrado pelo componente.
          aoConvidar: (comunidadeId: number) => api.convidar(usuarioId, comunidadeId).then(() => null),
        };
  /** Mini perfil (RN-6): abre a conversa direta, envia o texto e vai para ela (só se o cartão ainda for o mesmo). */
  const mensagemDireta = async (usuarioId: number, texto: string, ancora: HTMLElement): Promise<string | null> => {
    let dmId: number | undefined;
    const falha = await pedir(
      (c) => c.pedir('dm:abrir', { usuarioId }),
      (dm) => {
        acoes.salvarDm(dm);
        dmId = dm.id;
      },
    );
    if (falha || dmId === undefined) return falha ?? 'Não foi possível abrir a conversa.';
    const falhaEnvio = await enviarMensagem({ dmId }, texto, []);
    if (falhaEnvio) return falhaEnvio;
    // Outro cartão aberto no meio do envio: a mensagem foi, mas a pessoa não é levada para outra conversa.
    if (cartaoRef.current?.ancora !== ancora) return null;
    acoes.abrirDm(dmId);
    setAbaBarra('diretas');
    setVista('canal');
    setCartao(null);
    return null;
  };
  const editarMensagem = (id: number, texto: string) => pedir((c) => c.pedir('mensagem:editar', { id, texto }), acoes.atualizarMensagem);
  // A lista inteira chega também pelo evento; aplicar a resposta já mostra para quem clicou.
  const reagirMensagem = (id: number, emoji: string) => {
    const chave = (Object.entries(useLoja.getState().historicos) as [Chave, Historico | undefined][]).find(([, h]) =>
      h?.mensagens.some((m) => m.id === id),
    )?.[0];
    return pedir(
      (c) => c.pedir('reacao:alternar', { mensagemId: id, emoji }),
      (reacoes) => acoes.aplicarReacoes(id, chave ?? null, reacoes),
    );
  };
  const apagarMensagem = (id: number) => {
    const chave = (Object.entries(useLoja.getState().historicos) as [Chave, Historico | undefined][]).find(([, h]) =>
      h?.mensagens.some((m) => m.id === id),
    )?.[0];
    return pedir(
      (c) => c.pedir('mensagem:apagar', { id }),
      () => acoes.removerMensagem(id, chave ?? null),
    );
  };
  const removerCanal = (id: number) =>
    pedir(
      (c) => c.pedir('canal:remover', { id }),
      () => acoes.removerCanal(id),
    );

  function abrirAuditoria() {
    setPessoasAuditoria(usuarios.map((u) => ({ id: u.id, nome: u.nomeExibicao })));
    setVista('auditoria');
    // Inclui contas removidas que ainda têm registros no prazo; se falhar, fica a lista dos ativos.
    api
      .usuariosAdmin()
      .then((todos) =>
        setPessoasAuditoria(
          todos.map((u) => ({
            id: u.id,
            nome: u.nomeExibicao,
            removido: u.removido,
          })),
        ),
      )
      .catch(() => undefined);
  }

  const voltar = () => setVista('canal');

  /** RF-13: entra no canal de voz (sai do anterior, se houver). */
  // mover-e-afk (RF-5): a cada 15 s, quem está numa sala sem falar e sem mexer pelo tempo da AFK vai para ela.
  // afk-assistindo-transmissao: quem está assistindo à transmissão de alguém fica (como com câmera ou transmitindo).
  const afkAtual = useLoja((s) => s.afk);
  useEffect(() => {
    if (!afkAtual || minhaVoz === null || minhaVoz === afkAtual.canalId) return;
    ultimaFalaRef.current = Date.now();
    const t = setInterval(() => {
      void (async () => {
        const ocioso = (await ponte().presenca.ociosoSegundos?.().catch(() => 0)) ?? 0;
        const { afk, transmissoes, eu } = useLoja.getState();
        const ir = deveIrParaAfk({
          afk,
          minhaVoz: minhaVozRef.current,
          ociosoSegundos: ocioso,
          ultimaFalaMs: ultimaFalaRef.current,
          agora: Date.now() + relogioAfk.adiantarMs,
          camera: controlesRef.current.camera,
          tela: !!salaVozRef.current?.transmitindoTela(),
          assistindo: assistindoTransmissao(transmissoes, minhaVozRef.current, eu?.id),
        });
        if (!ir || !afk || entrandoRef.current !== null) return;
        await entrarVoz(afk.canalId, 'afk');
        if (minhaVozRef.current === afk.canalId) setAvisoVoz('Você foi para a sala de AFK por inatividade.');
      })();
    }, INTERVALO_VIGIA_AFK_MS);
    return () => clearInterval(t);
    // entrarVoz lê o estado atual por refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [afkAtual, minhaVoz]);

  // mover-e-afk (A7): a AFK mudou com a pessoa dentro. Na sala que deixou de ser AFK (sem poder falar pela mídia), ela
  // sai e entra de novo quando quiser; na sala que virou AFK, fica muda e sem câmera.
  const afkAnteriorRef = useRef<number | null>(afkAtual?.canalId ?? null);
  useEffect(() => {
    const antes = afkAnteriorRef.current;
    const agora = afkAtual?.canalId ?? null;
    afkAnteriorRef.current = agora;
    if (antes === agora) return;
    queueMicrotask(() => {
      const aqui = minhaVozRef.current;
      if (aqui === null) return;
      if (aqui === antes) {
        void sairVoz().then(() => setAvisoVoz('A sala de AFK mudou. Entre numa sala de voz para voltar à chamada.'));
      } else if (aqui === agora) {
        const troca = controlesAoTrocar(controlesRef.current, mudoAntesDaAfkRef.current, true);
        mudoAntesDaAfkRef.current = troca.mudoAntes;
        if (controlesRef.current.camera) void alternarCamera();
        definirControles({ ...troca.controles, camera: controlesRef.current.camera });
      }
    });
    // sairVoz, alternarCamera e definirControles leem o estado atual por refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [afkAtual]);

  /** mover-e-afk (R-3): pedido de troca que chegou durante uma entrada; vale o último, depois que ela terminar. */
  const trocaPendenteRef = useRef<{ canalId: number; motivo?: 'afk'; aviso?: string } | null>(null);
  /** mover-e-afk (RN-15): o mudo de antes de ir para a AFK, para voltar como estava ao sair dela. */
  const mudoAntesDaAfkRef = useRef<boolean | null>(null);
  /** `aviso`: o que mostrar ao entrar (quem moveu a pessoa); sem ele, a entrada limpa o aviso anterior. */
  async function entrarVoz(canalId: number, motivo?: 'afk', aviso?: string) {
    if (entrandoRef.current !== null) {
      trocaPendenteRef.current = { canalId, motivo, aviso };
      return;
    }
    entrandoRef.current = canalId;
    setEntrandoVoz(true);
    let sala: SalaVoz | null = null;
    try {
      sala = await obterSala();
    } catch {
      // Módulo de voz não carregou (arquivo corrompido?): tenta de novo na próxima vez.
      criandoSalaRef.current = null;
      setAvisoVoz('Não foi possível carregar a voz. Tente de novo.');
    }
    if (!sala || entrandoRef.current !== canalId) {
      entrandoRef.current = null;
      setEntrandoVoz(false);
      return;
    }
    if (!motivo) setAvisoVoz(aviso ?? null);
    setEntrandoVoz(true);
    const tinhaVoz = minhaVozRef.current !== null;
    // mover-e-afk: a câmera volta na sala nova (a sala desliga ao sair); na AFK, mudo e sem câmera.
    const cameraAntes = controlesRef.current.camera;
    const afk = useLoja.getState().afk?.canalId;
    const paraAfk = afk === canalId;
    const troca = controlesAoTrocar(controlesRef.current, mudoAntesDaAfkRef.current, paraAfk);
    mudoAntesDaAfkRef.current = troca.mudoAntes;
    if (troca.controles !== controlesRef.current) {
      controlesRef.current = troca.controles;
      setControlesEstado(controlesRef.current);
    }
    try {
      if (tinhaVoz) {
        setMinhaVoz(null);
        await sala.sair();
        // A transmissão não continua na sala nova (o som do sistema também para).
        void ponte()
          .captura?.pararSom?.()
          .catch(() => undefined);
      }
      const { url, token: tokenVoz } = await api.tokenVoz(canalId);
      sala.controlar({ ...controlesRef.current, ptt: false });
      await sala.entrar(url, tokenVoz, audioRef.current);
      const enviados = controlesRef.current;
      const r = await conexaoRef.current?.pedir('voz:estado', estadoVoz(canalId, sala.sid(), enviados, motivo));
      if (!r || !r.ok) {
        // Servidor recusou (ex.: canal removido nesse meio-tempo): não fica na mídia sem aparecer.
        await sala.sair();
        setAvisoVoz(r?.erro ?? 'Sem conexão com o servidor.');
        if (tinhaVoz) await conexaoRef.current?.pedir('voz:estado', estadoVoz(null));
        return;
      }
      setMinhaVoz(canalId);
      void tocadorRef.current?.carregar(useLoja.getState().sons);
      tocar('entrar');
      if (tinhaVoz && cameraAntes && !paraAfk && !controlesRef.current.camera) {
        const ligada = await sala.camera(true);
        if (ligada) definirControles({ ...controlesRef.current, camera: true });
      }
      // Mute/deafen trocados enquanto esperava a resposta: manda o estado atual.
      if (controlesRef.current !== enviados) void conexaoRef.current?.pedir('voz:estado', estadoVoz(canalId, sala.sid(), controlesRef.current));
    } catch (e) {
      setMinhaVoz(null);
      if (!(e as { cancelada?: boolean } | null)?.cancelada) {
        setAvisoVoz(e instanceof ErroApiCliente ? e.message : 'Não foi possível conectar à voz. Confira se o servidor de mídia está no ar.');
      }
      // Saiu do canal anterior e não entrou no novo: a presença antiga não pode ficar.
      if (tinhaVoz) await conexaoRef.current?.pedir('voz:estado', estadoVoz(null));
    } finally {
      entrandoRef.current = null;
      setEntrandoVoz(false);
      const pendente = trocaPendenteRef.current;
      trocaPendenteRef.current = null;
      if (pendente && pendente.canalId !== minhaVozRef.current) void entrarVoz(pendente.canalId, pendente.motivo, pendente.aviso);
    }
  }

  /** celular (RN-11): posso chamar esta pessoa (estou na voz deste servidor e ela não está na minha sala). */
  const podeChamar = (alvoId: number) =>
    !!recursos.chamar &&
    minhaVoz !== null &&
    alvoId !== usuario.id &&
    usuarios.some((u) => u.id === alvoId) &&
    voz.find((e) => e.usuarioId === alvoId)?.canalVozId !== minhaVoz &&
    // chamar-tocando (RN-1): só quem está online ou ausente (servidor antigo: como antes).
    (!recursos.chamadoV2 || chamavel(presencas[alvoId]));
  const chamarParaVoz = (alvoId: number) => {
    const nome = usuarios.find((u) => u.id === alvoId)?.nomeExibicao ?? 'a pessoa';
    void pedir(
      (c) => c.pedir('voz:chamar', { usuarioId: alvoId }),
      (r) => {
        if (!r?.id) return avisarChamar(`Chamado enviado para ${nome}.`);
        const fim = finsAdiantados.current.get(r.id);
        finsAdiantados.current.delete(r.id);
        if (!fim) return setChamando({ id: r.id, nome });
        const texto = textoFimChamado(fim.motivo, fim.nome);
        if (texto) avisarChamar(texto);
      },
    ).then((falha) => falha && avisarChamar(falha, true));
  };
  /** RN-5: quem chamou desiste. */
  const cancelarChamado = () => {
    const c = chamando;
    setChamando(null);
    if (c) void conexaoRef.current?.pedir('voz:cancelar', { id: c.id }).catch(() => undefined);
  };
  /** RN-4: quem foi chamado atende (entra na sala) ou recusa. */
  const responderChamado = (aceitar: boolean) => {
    const c = chamado;
    setChamado(null);
    if (!c) return;
    if (c.id) void conexaoRef.current?.pedir('voz:responder', { id: c.id, aceitar }).catch(() => undefined);
    if (aceitar) void entrarVoz(c.canalVozId);
  };

  const tocarSom = (somId: number) =>
    pedir(
      (c) => c.pedir('som:tocar', { somId }),
      () => setLiberadoEm(Date.now() + SOM_INTERVALO_MS),
    );
  const tocarAudio = (audioId: number) =>
    pedir(
      (c) => c.pedir('som:tocar', { audioId }),
      () => setLiberadoEm(Date.now() + SOM_INTERVALO_MS),
    );

  /** RF-27: antes de abrir o seletor, avisa se o canal já chegou no limite de transmissões ao mesmo tempo. */
  function abrirSeletorTela() {
    const canal = minhaVozRef.current;
    const outras = useLoja.getState().transmissoes.filter((t) => t.canalVozId === canal && t.usuarioId !== usuario.id);
    if (outras.length >= LIMITE_TELAS_POR_CANAL) {
      setAvisoVoz(`Já há ${LIMITE_TELAS_POR_CANAL} pessoas transmitindo neste canal.`);
      return;
    }
    setSeletorTela(true);
  }
  async function transmitirTela(fonte: FonteTela, audioSistema: boolean, qualidade: QualidadeTela) {
    fecharSeletorTela();
    const canal = minhaVozRef.current;
    const sala = salaVozRef.current;
    if (canal === null || !sala || iniciandoTelaRef.current) return;
    iniciandoTelaRef.current = true;
    setIniciandoTela(true);
    let ok = false;
    try {
      // A trava vem antes da captura (RN-10): se outro pegou, nada inicia.
      const r = await conexaoRef.current?.pedir('tela:pedir', { canalVozId: canal, qualidade });
      if (!r?.ok) {
        setAvisoVoz(r?.erro ?? 'Sem conexão com o servidor.');
        return;
      }
      try {
        // Som do sistema sempre sem o som do app: microfone virtual (Linux) ou porta (Windows 11), publicado à parte.
        // Uma porta que sobrou de outra escolha nunca é usada (e fechá-la para a captura antiga).
        descartarPortaSom();
        const escolha = await ponte().captura!.escolher(fonte.id, audioSistema);
        // RN-4 (som-sistema-windows): a captura não começou; a tela vai sem o som.
        if (escolha === 'falhou') setAvisoVoz(AVISO_SEM_SOM_SISTEMA);
        const fonteSom = escolha === 'microfone-virtual' || escolha === 'porta' ? escolha : 'nenhum';
        ok = await sala.transmitir(qualidade, fonteSom, telaRef.current.codec);
        if (!ok && fonteSom !== 'nenhum')
          void ponte()
            .captura?.pararSom()
            .catch(() => undefined);
        if (ok) {
          qualidadeAtualRef.current = qualidade;
          // Liberada por um vale (o cargo sozinho não cobria): segue até parar, mesmo se o vale vencer (RN-15).
          telaPorValeRef.current = !qualidadesPermitidas(usuario.cargo, permissoes).includes(qualidade);
          setPreviaMinhaTela(sala.faixaMinhaTela());
          setPreviaDaTelaInteira(fonte.tipo === 'tela');
          // Transmitindo a tela em que o app está: a prévia viraria espelho infinito, então não é desenhada.
          setPreviaMesmaTela(
            fonte.tipo === 'tela'
              ? ((await ponte()
                  .captura?.mesmaTela()
                  .catch(() => true)) ?? true)
              : false,
          );
        }
      } catch {
        setAvisoVoz('Não foi possível transmitir a tela.');
      }
      // Qualquer falha depois da trava: libera (senão o canal fica "ocupado" sem transmissão).
      if (!ok) await conexaoRef.current?.pedir('tela:parar', { canalVozId: canal });
    } finally {
      iniciandoTelaRef.current = false;
      setIniciandoTela(false);
    }
  }
  async function pararTela() {
    const canal = minhaVozRef.current;
    await salaVozRef.current?.pararTela();
    void ponte()
      .captura?.pararSom?.()
      .catch(() => undefined);
    if (canal !== null) await conexaoRef.current?.pedir('tela:parar', { canalVozId: canal });
  }

  // "Desconectar" na barra de voz de outro servidor: sai desta voz de verdade (não espera a carência de queda).
  const sairVozPedido = useEffectEvent(() => void sairVoz());
  // Item 54: enquanto esta tela está na voz, a atualização sai por ela antes de reiniciar.
  const sairVozAtualizar = useEffectEvent(() => sairVoz());
  const naVoz = minhaVoz !== null;
  useEffect(() => {
    if (!naVoz) return undefined;
    return registrarSaidaVoz(() => sairVozAtualizar());
  }, [naVoz]);
  useEffect(() => {
    if (pedidoSairVoz > 0) sairVozPedido();
  }, [pedidoSairVoz]);
  async function sairVoz() {
    pararSoundboard();
    if (minhaVozRef.current !== null) tocar('sair');
    setMinhaVoz(null);
    trocaPendenteRef.current = null;
    // Saindo da AFK pela porta (sem entrar noutra sala): o mudo volta como estava.
    if (mudoAntesDaAfkRef.current !== null) {
      controlesRef.current = { ...controlesRef.current, mudo: mudoAntesDaAfkRef.current };
      setControlesEstado(controlesRef.current);
      mudoAntesDaAfkRef.current = null;
    }
    await salaVozRef.current?.sair();
    void ponte()
      .captura?.pararSom?.()
      .catch(() => undefined);
    await conexaoRef.current?.pedir('voz:estado', estadoVoz(null));
  }

  return (
    <div className="layout-principal">
      {conexao !== 'conectado' && (
        <div className="faixa-conexao" role="status" data-testid="faixa-conexao">
          {conexao === 'conectando' ? 'Conectando…' : 'Sem conexão com o servidor. Reconectando…'}
        </div>
      )}
      {dialogoModeracao && (
        <DialogoModeracao
          tipo={dialogoModeracao.tipo}
          nome={usuarios.find((u) => u.id === dialogoModeracao.usuarioId)?.nomeExibicao ?? 'alguém'}
          aoFechar={() => setDialogoModeracao(null)}
          aoConfirmar={async ({ minutos, motivo }) => {
            const id = dialogoModeracao.usuarioId;
            if (dialogoModeracao.tipo === 'castigo') acoes.atualizarUsuario(await api.castigar(id, minutos, motivo));
            else if (dialogoModeracao.tipo === 'expulsar') await api.expulsar(id, motivo);
            else await api.banir(id, motivo);
          }}
        />
      )}
      {cartao && (
        <CartaoPessoa
          key={cartao.usuarioId}
          usuario={pessoas.find((p) => p.id === cartao.usuarioId)}
          servidorUrl={servidorUrl}
          x={cartao.x}
          y={cartao.y}
          eu={cartao.usuarioId === usuario.id}
          status={presencas[cartao.usuarioId] ?? 'offline'}
          atividade={textosAtividade(atividades[cartao.usuarioId])}
          funcao={(() => {
            const u = pessoas.find((p) => p.id === cartao.usuarioId);
            const f = u ? cargoVisivel(u) : undefined;
            return f ? { nome: f.nome, cor: f.cor } : undefined;
          })()}
          carregarPerfil={cartao.usuarioId !== usuario.id && pessoas.some((p) => p.id === cartao.usuarioId) ? carregarPerfil : undefined}
          aoMensagem={(texto) => mensagemDireta(cartao.usuarioId, texto, cartao.ancora)}
          convite={pessoas.some((p) => p.id === cartao.usuarioId) ? conviteDe(cartao.usuarioId) : undefined}
          aoConversar={() => {
            setCartao(null);
            conversarCom(cartao.usuarioId);
          }}
          aoVerPerfil={() => {
            setCartao(null);
            setPerfilCompleto(cartao.usuarioId);
          }}
          aoEditarPerfil={() => {
            setCartao(null);
            setConfigAberta('conta');
          }}
          aoFechar={fecharCartao}
        />
      )}
      {perfilCompleto !== null && pessoas.find((p) => p.id === perfilCompleto) && (
        <PerfilCompleto
          key={perfilCompleto}
          usuario={pessoas.find((p) => p.id === perfilCompleto)!}
          servidorUrl={servidorUrl}
          eu={perfilCompleto === usuario.id}
          status={presencas[perfilCompleto] ?? 'offline'}
          atividade={textosAtividade(atividades[perfilCompleto])}
          funcao={(() => {
            const f = cargoVisivel(pessoas.find((p) => p.id === perfilCompleto)!);
            return f ? { nome: f.nome, cor: f.cor } : undefined;
          })()}
          pessoas={pessoas}
          carregarPerfil={() => api.perfilDe(perfilCompleto)}
          amizade={amizades.find((a) => a.usuarioId === perfilCompleto)?.situacao}
          aoConversar={() => {
            setPerfilCompleto(null);
            conversarCom(perfilCompleto);
          }}
          aoPedirAmizade={() => pedirAmizade(perfilCompleto)}
          aoAceitarAmizade={() => aceitarAmizade(perfilCompleto)}
          aoRemoverAmizade={() => removerAmizade(perfilCompleto)}
          aoFechar={() => setPerfilCompleto(null)}
        />
      )}
      {menuPessoa && pessoas.find((p) => p.id === menuPessoa.usuarioId) && (
        <MenuPessoa
          // Outra pessoa (clique direito ou tecla de menu sem fechar antes): monta de novo, com a lista de convite dela.
          key={menuPessoa.usuarioId}
          usuario={pessoas.find((p) => p.id === menuPessoa.usuarioId)!}
          x={menuPessoa.x}
          y={menuPessoa.y}
          servidorUrl={servidorUrl}
          eu={menuPessoa.usuarioId === usuario.id}
          volume={pessoasVoz.volumes[String(menuPessoa.usuarioId)] ?? 1}
          silenciado={pessoasVoz.silenciados.includes(menuPessoa.usuarioId)}
          amizade={amizades.find((a) => a.usuarioId === menuPessoa.usuarioId)?.situacao}
          aoVolume={(v) => volumePessoa(menuPessoa.usuarioId, v)}
          aoSilenciar={(sim) => silenciarPessoa(menuPessoa.usuarioId, sim)}
          aoConversar={() => conversarCom(menuPessoa.usuarioId)}
          aoPedirAmizade={() => pedirAmizade(menuPessoa.usuarioId)}
          aoAceitarAmizade={() => aceitarAmizade(menuPessoa.usuarioId)}
          aoRemoverAmizade={() => removerAmizade(menuPessoa.usuarioId)}
          aoFechar={fecharMenuPessoa}
          atividade={textosAtividade(atividades[menuPessoa.usuarioId])}
          convite={conviteDe(menuPessoa.usuarioId)}
          aoChamar={podeChamar(menuPessoa.usuarioId) ? () => chamarParaVoz(menuPessoa.usuarioId) : undefined}
          mover={(() => {
            // mover-e-afk (RF-2): a pessoa está em chamada aqui e eu posso movê-la (o servidor confere de novo).
            const alvo = usuarios.find((u) => u.id === menuPessoa.usuarioId);
            const naVoz = voz.find((e) => e.usuarioId === menuPessoa.usuarioId);
            if (!alvo || !naVoz || alvo.id === usuario.id || !permissoes.has('mover_membros')) return undefined;
            if (!ehAdmin && (alvo.cargo === 'admin' || alvo.id === donoServidor || permissoesDe({ ...alvo, castigoAte: null }, funcoes).has('mover_membros'))) return undefined;
            return {
              salas: canais.filter((c) => c.tipo === 'voz' && c.id !== naVoz.canalVozId).map((c) => ({ id: c.id, nome: c.nome })),
              aoMover: (canalVozId: number) => void moverPessoa(alvo.id, canalVozId),
              aoDesconectar: () =>
                void pedir(
                  (c) => c.pedir('voz:desconectar', { usuarioId: alvo.id }),
                  () => undefined,
                ).then((falha) => falha && setAvisoVoz(falha)),
            };
          })()}
          moderacao={(() => {
            const alvoMod = usuarios.find((u) => u.id === menuPessoa.usuarioId);
            if (!alvoMod || alvoMod.id === usuario.id || alvoMod.cargo === 'admin' || alvoMod.id === donoServidor || !permissoes.has('moderar_membros'))
              return undefined;
            // Quem não é administrador não modera outro moderador (o servidor também confere).
            if (!ehAdmin && permissoesDe({ ...alvoMod, castigoAte: null }, funcoes).has('moderar_membros')) return undefined;
            return {
              castigoAte: alvoMod.castigoAte && alvoMod.castigoAte > Date.now() ? alvoMod.castigoAte : null,
              aoAbrir: (tipo: TipoModeracao) => setDialogoModeracao({ tipo, usuarioId: alvoMod.id }),
              aoTirarCastigo: () =>
                void api
                  .tirarCastigo(alvoMod.id)
                  .then(acoes.atualizarUsuario)
                  .catch((e: unknown) => setAvisoVoz(e instanceof Error ? e.message : 'Não foi possível tirar o castigo.')),
            };
          })()}
        />
      )}
      <ContextoConvite.Provider value={contextoConvite}>
        <ContextoPerfil.Provider value={abrirPerfil}>
          {estreito && gaveta && <div className="fundo-gaveta" aria-hidden="true" onClick={() => setGaveta(null)} />}
          <div
            ref={layoutRef}
            className={
              estreito
                ? `layout-colunas estreito${gaveta ? ` gaveta-${gaveta}` : ''}${painelDireito !== 'membros' ? ' painel-aberto' : ''}`
                : `layout-colunas${ocultos.canais ? ' sem-canais' : ''}${ocultos.membros && painelDireito === 'membros' ? ' sem-membros' : ''}`
            }
            style={{ '--largura-canais': `${larguraCanais}px`, '--largura-membros': `${larguraMembros}px` } as CSSProperties}
          >
            {!estreito && mostraCanais && (
              <Divisoria
                className="divisoria-canais"
                rotulo="Largura da coluna de canais"
                lado="esquerda"
                valor={larguraCanais}
                min={limCanais.min}
                max={limCanais.max}
                padrao={COLUNA_CANAIS.padrao}
                aoMudar={(v) => setColunas((c) => ({ ...c, canais: v }))}
                aoSoltar={(v) => gravarColunas({ ...colunas, canais: v })}
              />
            )}
            {!estreito && mostraMembros && (
              <Divisoria
                className="divisoria-membros"
                rotulo="Largura da coluna de membros"
                lado="direita"
                valor={larguraMembros}
                min={limMembros.min}
                max={limMembros.max}
                padrao={COLUNA_MEMBROS.padrao}
                aoMudar={(v) => setColunas((c) => ({ ...c, membros: v }))}
                aoSoltar={(v) => gravarColunas({ ...colunas, membros: v })}
              />
            )}
            <aside
              className="coluna-esquerda"
              // celular (T5): tocar num canal (mesmo o que já está aberto) fecha a gaveta.
              onClickCapture={(e) => {
                if (estreito && gaveta === 'canais' && (e.target as HTMLElement).closest('button.canal')) setGaveta(null);
              }}
            >
              <BarraLateral
                aoEsconder={() => alternarVisao('canais')}
                aba={abaBarra}
                aoMudarAba={setAbaBarra}
                aoConversarCom={conversarCom}
                amizades={amizades}
                aoPedirAmizade={pedirAmizade}
                aoAceitarAmizade={aceitarAmizade}
                aoRemoverAmizade={removerAmizade}
                aoMenuPessoa={abrirMenuPessoa}
                afkCanalId={afkServidor?.canalId ?? null}
                aoMover={permissoes.has('mover_membros') ? (alvo, canal) => void moverPessoa(alvo, canal) : undefined}
                aoMoverCanal={permissoes.has('gerenciar_canais') && recursos.reordenarCanais ? moverCanal : undefined}
                nomeServidor={nomeServidor ?? servidorUrl}
                canais={canais}
                canalAtivo={vistaAtual === 'canal' && dmAtiva === null ? canalAtivo : null}
                dms={dms}
                usuarios={pessoas}
                dmAtiva={vistaAtual === 'canal' ? dmAtiva : null}
                naoLidas={naoLidas}
                aoAbrirDm={(id) => {
                  acoes.abrirDm(id);
                  setVista('canal');
                }}
                aoAbrir={(id) => {
                  acoes.abrirCanal(id);
                  setVista('canal');
                }}
                aoCriar={criarCanal}
                ehAdmin={ehAdmin}
                aoRenomear={renomearCanal}
                aoRemover={removerCanal}
                voz={voz}
                falando={falando}
                minhaVoz={minhaVoz}
                servidorUrl={servidorUrl}
                aoEntrarVoz={(id) => void entrarVoz(id)}
                euId={usuario.id}
                pessoasVoz={pessoasVoz}
                aoVolumePessoa={volumePessoa}
                aoSilenciarPessoa={silenciarPessoa}
                presencas={presencas}
                atividades={atividades}
                transmissoes={transmissoes}
                silenciadas={silenciadasAqui}
              />
              {(minhaVoz !== null || entrandoVoz || avisoVoz) && (
                <section className="painel-voz" aria-label="Conexão de voz">
                  <p className="estado" role="status">
                    {entrandoVoz ? (
                      'Conectando à voz…'
                    ) : minhaVoz !== null && reconectandoVoz ? (
                      <>
                        <strong className="reconectando">Reconectando à voz…</strong>
                        {canais.find((c) => c.id === minhaVoz)?.nome}
                      </>
                    ) : minhaVoz !== null ? (
                      <>
                        <strong>
                          Voz conectada
                          {ping !== undefined && (
                            <span
                              className={`ping ${ping < 100 ? 'bom' : ping < 200 ? 'medio' : 'ruim'}`}
                              title="Ida e volta até o servidor de voz"
                              aria-label={`Ping ${ping} milissegundos`}
                            >
                              {ping} ms
                            </span>
                          )}
                        </strong>
                        {canais.find((c) => c.id === minhaVoz)?.nome}
                      </>
                    ) : (
                      avisoVoz
                    )}
                  </p>
                  {minhaVoz !== null && (
                    <PainelMusica
                      estado={musica.find((m) => m.canalVozId === minhaVoz)}
                      usuarios={usuarios}
                      aoComando={comandoMusica}
                      filaAberta={filaMusicaAberta}
                      aoAlternarFila={() => setFilaMusicaAberta(!filaMusicaAberta)}
                      volume={pessoasVoz.volumes[IDENTIDADE_BOT_MUSICA] ?? VOLUME_BOT_PADRAO}
                      aoVolume={(v) => volumePessoa(IDENTIDADE_BOT_MUSICA, v)}
                    />
                  )}
                  {minhaVoz !== null && !entrandoVoz && (
                    <>
                      <span
                        className={`transmitindo${transmitindo && !controles.mudo && !controles.surdo ? ' ativo' : ''}`}
                        role="img"
                        aria-label={transmitindo ? 'Transmitindo' : 'Microfone em silêncio'}
                        title={`${transmitindo ? 'Transmitindo' : 'Em silêncio'}${ping !== undefined ? ` · ping ${ping} ms` : ''}`}
                      />
                      <button
                        type="button"
                        className={`icone controle${controles.mudo || controles.surdo ? ' desligado' : ''}`}
                        aria-pressed={controles.mudo || controles.surdo}
                        aria-label="Mutar microfone"
                        title="Mutar microfone (mute)"
                        onClick={alternarMudo}
                      >
                        <Icone nome={controles.mudo || controles.surdo ? 'microfoneDesligado' : 'microfone'} />
                      </button>
                      <button
                        type="button"
                        className={`icone controle${controles.surdo ? ' desligado' : ''}`}
                        aria-pressed={controles.surdo}
                        aria-label="Desligar áudio"
                        title="Desligar áudio (deafen)"
                        onClick={alternarSurdo}
                      >
                        <Icone nome={controles.surdo ? 'foneDesligado' : 'fone'} />
                      </button>
                      <VolumeChamada volume={audio.volumeChamada} aoMudar={(v) => void mudarAudio({ ...audioRef.current, volumeChamada: v })} />
                      <button
                        type="button"
                        className={`icone controle${controles.camera ? ' ligado' : ''}`}
                        aria-pressed={controles.camera}
                        aria-label="Câmera"
                        disabled={!controles.camera && !permissoes.has('usar_camera')}
                        title={!permissoes.has('usar_camera') ? 'Seu cargo não libera a câmera' : controles.camera ? 'Desligar câmera' : 'Ligar câmera'}
                        onClick={() => void alternarCamera()}
                      >
                        <Icone nome="camera" />
                      </button>
                      {ponte().captura && (
                      <button
                        type="button"
                        className={`icone controle${minhaTela ? ' ligado' : ''}`}
                        aria-pressed={minhaTela}
                        aria-label="Transmitir tela"
                        ref={botaoTelaRef}
                        disabled={iniciandoTela || (!minhaTela && !permissoes.has('transmitir_tela'))}
                        title={
                          !permissoes.has('transmitir_tela')
                            ? 'Seu cargo não libera transmitir a tela'
                            : iniciandoTela
                              ? 'Iniciando a transmissão…'
                              : minhaTela
                                ? 'Parar transmissão'
                                : 'Transmitir tela'
                        }
                        onClick={() => (minhaTela ? void pararTela() : abrirSeletorTela())}
                      >
                        <Icone nome="tela" />
                      </button>
                      )}
                      <button
                        type="button"
                        className={`icone controle${soundboardAberto ? ' ligado' : ''}`}
                        aria-expanded={soundboardAberto}
                        aria-label="Tocar sons"
                        disabled={!permissoes.has('tocar_sons')}
                        title={permissoes.has('tocar_sons') ? 'Soundboard: tocar sons para o canal' : 'Seu cargo não libera o soundboard'}
                        onClick={() => setSoundboardAberto(!soundboardAberto)}
                      >
                        <Icone nome="sons" />
                      </button>
                      {modoCameras.flutuante && videos.length > 0 && (
                        <button
                          type="button"
                          className="icone controle"
                          aria-label="Voltar as câmeras ao lugar"
                          title="Voltar as câmeras ao lugar (canto de cima, à vista)"
                          onClick={voltarCamerasAoLugar}
                        >
                          <Icone nome="janela" />
                        </button>
                      )}
                      <button type="button" className="icone controle sair-voz" aria-label="Sair da voz" title="Sair da voz" onClick={() => void sairVoz()}>
                        <Icone nome="desligar" />
                      </button>
                    </>
                  )}
                  {minhaVoz === null && !entrandoVoz && avisoVoz && (
                    <button type="button" className="secundario" aria-label="Fechar aviso da voz" onClick={() => setAvisoVoz(null)}>
                      ×
                    </button>
                  )}
                </section>
              )}
              {minhaVoz !== null && avisoVoz && <AvisoVoz texto={avisoVoz} aoFechar={() => setAvisoVoz(null)} />}
              <AvisoTransmissaoBonus
                transmitindo={minhaTela}
                jogosLigado={prefAtividade.jogos}
                jogoDetectado={pontos?.jogoDetectado}
                aoAbrirAtividade={() => {
                  setConfigChave((n) => n + 1);
                  setConfigAberta('atividade');
                }}
              />
              {chamado && (
                <div className="aviso-chamado" role="alert">
                  <span>
                    <strong>{chamado.porNome}</strong> está te chamando na sala <strong>{chamado.canalNome}</strong>
                  </span>
                  <button type="button" onClick={() => responderChamado(true)}>
                    Entrar
                  </button>
                  <button type="button" className="secundario" onClick={() => responderChamado(false)}>
                    Recusar
                  </button>
                </div>
              )}
              {chamando && minhaVoz !== null && (
                <div className="aviso-chamado chamando" role="status">
                  <span>Chamando {chamando.nome}…</span>
                  <button type="button" className="secundario" onClick={cancelarChamado}>
                    Cancelar
                  </button>
                </div>
              )}
              <AvisoRoubo aviso={avisoRoubo} aoFechar={() => setAvisoRoubo(null)} />
              {avisoChamar && (
                <p className={avisoChamar.erro ? 'erro' : 'aviso-ok'} role="status" key={avisoChamar.n}>
                  {avisoChamar.texto}
                </p>
              )}
              {/* Região viva sempre montada: o leitor de tela anuncia quando o texto muda. */}
              <p className={`aviso-som${avisoSom ? '' : ' vazio'}`} aria-live="polite" aria-atomic="true">
                {avisoSom ? `🔊 ${avisoSom.texto}` : ''}
              </p>
              {soundboardAberto && (
                <PainelSoundboard
                  sons={sons}
                  naVoz={minhaVoz !== null}
                  liberadoEm={liberadoEm}
                  volume={prefSons.soundboard}
                  aoVolume={(v) => mudarSons({ ...sonsRef.current, soundboard: v })}
                  aoTocar={tocarSom}
                  atalhoDe={atalhoDoSom}
                  meusSons={audiosLoja}
                  aoTocarAudio={pontos?.audiosIds !== undefined ? tocarAudio : undefined}
                  aoAbrirLoja={() => setVista('loja')}
                  aoFechar={() => setSoundboardAberto(false)}
                />
              )}
              <section className="painel-usuario" aria-label="Você">
                <div className="painel-usuario-topo">
                  <Avatar usuario={usuario} servidorUrl={servidorUrl} tamanho={34} />
                  <div className="painel-usuario-nomes">
                    <p className="nome" data-testid="usuario-logado">
                      Olá, {usuario.nomeExibicao}
                    </p>
                    <p className="suave">
                      {ehAdmin ? 'Administrador' : (funcoes.find((f) => f.id === usuario.funcaoId)?.nome ?? 'Membro')} · {nomeServidor ?? servidorUrl}
                    </p>
                    <SeletorStatus valor={escolhaStatus} aoMudar={mudarStatus} />
                    {pontos && (
                      <button type="button" className="saldo-pontos" title="Seus pontos (abre a loja)" onClick={() => setVista('loja')}>
                        <span className="loja-estrela" aria-hidden="true" />
                        <span data-testid="saldo-painel">{pontos.saldo.toLocaleString('pt-BR')}</span>
                        <span className="so-leitor"> pontos, abrir a loja</span>
                      </button>
                    )}
                    {pontos && <IndicadoresPontos estado={pontos} regras={regrasBonus} />}
                  </div>
                  <button
                    type="button"
                    className="icone abrir-menu"
                    aria-label="Menu"
                    title="Perfil, configurações, convite, administração…"
                    aria-expanded={menuAberto}
                    aria-controls="menu-usuario"
                    onClick={(e) => {
                      e.stopPropagation();
                      setMenuAberto(!menuAberto);
                    }}
                  >
                    <Icone nome="engrenagem" tamanho={20} />
                    {decideEnvios && !!enviosPendentes && (
                      <span className="contador" aria-hidden="true" title="Bugs e áudios esperando decisão" data-testid="envios-pendentes">
                        {enviosPendentes}
                      </span>
                    )}
                  </button>
                </div>
                {/* Backlog v2, item 8: as opções saíram do canto (eram 10 botões soltos) para este menu. */}
                {menuAberto && (
                  <div id="menu-usuario" className="menu-usuario" onClick={() => setMenuAberto(false)}>
                    <button type="button" onClick={() => setConfigAberta('conta')}>
                      Meu perfil
                    </button>
                    <button type="button" onClick={() => setConfigAberta('voz')}>
                      Configurações
                    </button>
                    {pontos && (
                      <button type="button" onClick={() => setVista('loja')}>
                        Loja
                      </button>
                    )}
                    {mandaEnvios && (
                      <button type="button" onClick={() => setVista('relatar')}>
                        Relatar bug ou sugerir
                      </button>
                    )}
                    <button type="button" onClick={() => setConfigAberta('novidades')}>
                      Novidades
                    </button>
                    {aoAtualizarApp && (
                      <button type="button" onClick={aoAtualizarApp}>
                        Atualizar o app
                      </button>
                    )}
                    {linkConvite && (
                      <button
                        type="button"
                        onClick={() =>
                          void ponte()
                            .areaTransferencia.copiar(linkConvite)
                            .then(() => setCopiado('Link de convite copiado.'))
                            .catch(() => setCopiado('Não foi possível copiar o link.'))
                            .finally(() => setTimeout(() => setCopiado(null), 4000))
                        }
                      >
                        Copiar link de convite
                      </button>
                    )}
                    {(ehAdmin ||
                      ehAdminDaInstalacao ||
                      decideEnvios ||
                      ['gerenciar_convite', 'gerenciar_sons', 'ver_auditoria'].some((p) => permissoes.has(p as Permissao))) && (
                      <>
                        <p className="menu-grupo">Administração</p>
                        {ehAdmin && (
                          <button type="button" onClick={() => setVista('membros')}>
                            Membros
                          </button>
                        )}
                        {permissoes.has('gerenciar_convite') && (
                          <button type="button" onClick={() => setVista('convite')}>
                            Convite
                          </button>
                        )}
                        {permissoes.has('gerenciar_sons') && (
                          <button type="button" onClick={() => setVista('sons')}>
                            Soundboard
                          </button>
                        )}
                        {ehAdminDaInstalacao && (
                          <button type="button" onClick={() => setVista('toouvini')}>
                            Bot de música (ToOuvini)
                          </button>
                        )}
                        {/* Só com servidor que já tem os áudios da loja (servidor antigo não manda audiosIds). */}
                        {ehAdminDaInstalacao && pontos?.audiosIds !== undefined && (
                          <button type="button" onClick={() => setVista('audios-loja')}>
                            Áudios da loja
                          </button>
                        )}
                        {decideEnvios && (
                          <button type="button" onClick={() => setVista('envios')}>
                            Bugs e sugestões
                            {!!enviosPendentes && (
                              <>
                                <span className="contador" aria-hidden="true">
                                  {enviosPendentes}
                                </span>
                                <span className="so-leitor">, {enviosPendentes} esperando decisão</span>
                              </>
                            )}
                          </button>
                        )}
                        {/* Pelo principal (a rota exige o administrador do principal), mesmo aberto noutro servidor. */}
                        <BotaoAtualizarServidor
                          podePedir={ehAdminDaInstalacao}
                          api={apiPrincipal}
                          aoResponder={(r) => {
                            setPedidoAtualizacao(r);
                            clearTimeout(prazoPedidoRef.current);
                            prazoPedidoRef.current = setTimeout(() => setPedidoAtualizacao(null), 8000);
                          }}
                        />
                        {permissoes.has('ver_auditoria') && (
                          <button type="button" onClick={abrirAuditoria}>
                            Auditoria
                          </button>
                        )}
                      </>
                    )}
                    <hr />
                    {ehAdmin && (
                      <button type="button" onClick={() => setVista('servidor')}>
                        Editar servidor
                      </button>
                    )}
                    {servidorId !== null && servidorId !== 1 && donoServidor !== usuario.id && (
                      <button type="button" onClick={() => void sairDoServidor()}>
                        Sair do servidor
                      </button>
                    )}
                    {servidorId !== null && servidorId !== 1 && donoServidor === usuario.id && (
                      <button type="button" className="sair" onClick={() => void excluirServidor()}>
                        Excluir servidor
                      </button>
                    )}
                    <button type="button" onClick={aoTrocarServidor}>
                      Trocar servidor
                    </button>
                    <button type="button" className="sair" onClick={aoSair}>
                      Sair
                    </button>
                    <p className="versao-app" title="Versão do app e do servidor">
                      ToFalany v{ponte().versao || '?'}
                      {versaoServidor && ` · servidor v${versaoServidor}`}
                    </p>
                  </div>
                )}
                {copiado && (
                  <p className="aviso-ok" role="status">
                    {copiado}
                  </p>
                )}
                {pedidoAtualizacao && (
                  <p className={pedidoAtualizacao.ok ? 'aviso-ok' : 'erro'} role="status">
                    {pedidoAtualizacao.texto}
                  </p>
                )}
              </section>
            </aside>

            <ContextoPrevia.Provider value={buscarPrevia}>
              <main className="conteudo">
                {deCastigo && (
                  <section className="aviso-castigo" role="status" aria-label="Você está de castigo">
                    <span>
                      ⏳ Você está de castigo neste servidor até{' '}
                      <strong>
                        {new Date(castigoAte).toLocaleString('pt-BR', {
                          hour: '2-digit',
                          minute: '2-digit',
                          ...(new Date(castigoAte).toDateString() !== new Date().toDateString() ? { day: '2-digit', month: '2-digit' } : {}),
                        })}
                      </strong>
                      . Enquanto isso, não dá para escrever, entrar na voz nem transmitir.
                      {meuCastigo?.motivo && (
                        <>
                          {' '}
                          Motivo: <em>{meuCastigo.motivo}</em>
                        </>
                      )}
                    </span>
                  </section>
                )}
                {vozEmOutro && minhaVoz === null && (
                  <section className="aviso-voz-outro" aria-label="Voz em outro servidor">
                    <span>
                      <Icone nome="altoFalante" tamanho={16} /> Na voz em <strong>{vozEmOutro.canal}</strong> · {vozEmOutro.servidor}
                    </span>
                    <button type="button" className="secundario" onClick={vozEmOutro.aoVoltar}>
                      Voltar
                    </button>
                    <button type="button" className="perigo" onClick={vozEmOutro.aoDesconectar}>
                      Desconectar
                    </button>
                  </section>
                )}
                {minhaTela && (
                  <section className="aviso-transmissao" aria-label="Sua transmissão">
                    <span className="com-icone">
                      <Icone nome="tela" tamanho={16} /> Você está transmitindo a tela.
                    </span>
                    <Espectadores nomes={nomesDeIds(transmissoes.find((t) => t.canalVozId === minhaVoz && t.usuarioId === usuario.id)?.espectadores)} />
                    {faixaPrevia && (
                      <button type="button" className="secundario" aria-pressed={verPrevia} onClick={() => setVerPrevia(!verPrevia)}>
                        {verPrevia ? 'Ocultar prévia' : 'Ver prévia'}
                      </button>
                    )}
                    <button type="button" className="perigo" disabled={iniciandoTela} onClick={() => void pararTela()}>
                      Parar transmissão
                    </button>
                    {faixaPrevia && verPrevia && <PreviaLocal faixa={faixaPrevia} telaInteira={previaDaTelaInteira} mesmaTela={previaMesmaTela} aoOcultar={() => setVerPrevia(false)} />}
                  </section>
                )}
                {transmissoes
                  .filter((t) => t.canalVozId === minhaVoz && t.usuarioId !== usuario.id)
                  .map((t) => (
                    <PainelTransmissao
                      key={t.usuarioId}
                      id={t.usuarioId}
                      nome={usuarios.find((u) => u.id === t.usuarioId)?.nomeExibicao ?? 'Alguém'}
                      faixa={telasRemotas.find((v) => v.usuarioId === t.usuarioId)?.faixa}
                      espectadores={nomesDeIds(t.espectadores)}
                      conectado={conexao === 'conectado'}
                      aoSom={(o) => salaVozRef.current?.somDaTela(t.usuarioId, o)}
                      aoAssistir={(assistindo) =>
                        void conexaoRef.current?.pedir('tela:assistir', { canalVozId: t.canalVozId, usuarioId: t.usuarioId, assistindo }).catch(() => undefined)
                      }
                    />
                  ))}
                {!ocultos.cameras && <GradeVideos videos={videos} usuarios={usuarios} euId={usuario.id} />}
                {vistaAtual === 'auditoria' ? (
                  <TelaAuditoria api={api} pessoas={pessoasAuditoria} canais={canais} aoVoltar={voltar} />
                ) : vistaAtual === 'membros' ? (
                  <TelaMembros
                    eu={usuario}
                    usuarios={usuarios}
                    servidorUrl={servidorUrl}
                    api={api}
                    aoAtualizar={acoes.atualizarUsuario}
                    aoRemover={acoes.removerUsuario}
                    aoVoltar={voltar}
                    copiar={(texto) => ponte().areaTransferencia.copiar(texto)}
                    funcoes={funcoes}
                    adminDaInstalacao={ehAdminDaInstalacao}
                    contaApi={apiPrincipal}
                  />
                ) : vistaAtual === 'servidor' ? (
                  <TelaEditarServidor
                    api={api}
                    nome={nomeServidor ?? ''}
                    iconeUrl={iconeServidor}
                    servidorUrl={separarComunidade(servidorUrl).base}
                    aoVoltar={voltar}
                    canaisVoz={canais.filter((c) => c.tipo === 'voz')}
                    afk={servidorId !== null ? afkServidor : undefined}
                  />
                ) : vistaAtual === 'toouvini' ? (
                  // O ToOuvini é da instalação: fala sempre com o servidor principal (o mesmo login vale lá).
                  <TelaToOuvini api={apiPrincipal} aoVoltar={voltar} />
                ) : vistaAtual === 'audios-loja' ? (
                  // Áudios da loja: da instalação, pelo servidor principal (audios-na-loja, A8).
                  <TelaAudiosLoja api={apiPrincipal as Parameters<typeof TelaAudiosLoja>[0]['api']} servidorUrl={separarComunidade(servidorUrl).base} aoVoltar={voltar} />
                ) : vistaAtual === 'envios' ? (
                  // Os envios são da instalação: pelo servidor principal, como os áudios da loja.
                  <TelaEnvios
                    api={apiPrincipal as Parameters<typeof TelaEnvios>[0]['api']}
                    servidorUrl={separarComunidade(servidorUrl).base}
                    pendentes={enviosPendentes ?? 0}
                    aoVoltar={voltar}
                  />
                ) : vistaAtual === 'relatar' ? (
                  <TelaRelatar
                    api={api as Parameters<typeof TelaRelatar>[0]['api']}
                    versaoApp={ponte().versao}
                    sistema={sistemaDoAgente(navigator.userAgent)}
                    atualizacao={avisosEnvios.length}
                    aoVoltar={voltar}
                  />
                ) : vistaAtual === 'loja' && pontos ? (
                  <TelaLoja
                    estado={pontos}
                    api={api}
                    servidorUrl={servidorUrl}
                    temaAtual={tema}
                    aoUsarTema={mudarTema}
                    aoComprar={acoes.definirPontos}
                    aoVoltar={voltar}
                    comPocoes={!!recursos.pocoes}
                    comEnvios={mandaEnvios}
                    atualizacaoEnvios={avisosEnvios.length}
                    regrasBonus={regrasBonus}
                  />
                ) : vistaAtual === 'sons' ? (
                  <TelaSons sons={sons} servidorUrl={servidorUrl} api={api} aoSalvar={acoes.salvarSom} aoRemover={acoes.tirarSom} aoVoltar={voltar} />
                ) : vistaAtual === 'convite' ? (
                  <TelaConvite api={api} aoVoltar={voltar} />
                ) : dmAtiva !== null && dms.some((d) => d.id === dmAtiva) ? (
                  <DmAberta
                    extras={barraVisao}
                    antes={mostrarCanais}
                    key={`dm-${dmAtiva}`}
                    dm={dms.find((d) => d.id === dmAtiva)!}
                    outro={pessoas.find((u) => u.id === dms.find((d) => d.id === dmAtiva)!.outroId)}
                    usuarios={pessoas}
                    servidorUrl={servidorUrl}
                    euId={usuario.id}
                    api={api}
                    aoEnviar={(dmId, texto, anexos, opcoes) => enviarMensagem({ dmId }, texto, anexos, opcoes)}
                    aoEditarMensagem={editarMensagem}
                    aoApagarMensagem={apagarMensagem}
                    aoReagirMensagem={reagirMensagem}
                    aoFixarMensagem={recursos.fixar ? fixarMensagem : undefined}
                    klipy={klipy}
                    aoDigitar={(dmId) => conexaoRef.current?.avisarDigitando({ dmId })}
                    silenciada={silenciadasAqui.includes(`d:${dmAtiva}`)}
                    aoSilenciar={(sim) => silenciarConversa(`d:${dmAtiva}`, sim)}
                    aoChamar={(() => {
                      const outro = dms.find((d) => d.id === dmAtiva)?.outroId;
                      return outro !== undefined && podeChamar(outro) ? () => chamarParaVoz(outro) : undefined;
                    })()}
                  />
                ) : (
                  <CanalAberto
                    extras={barraVisao}
                    antes={mostrarCanais}
                    key={canalAtivo ?? 'nenhum'}
                    canal={canais.find((c) => c.id === canalAtivo)}
                    ehAdmin={ehAdmin}
                    // Item 51: quem tem "Apagar mensagens" pelo cargo (sem ser administrador) também apaga as dos outros.
                    podeApagarAlheias={permissoes.has('apagar_mensagens')}
                    somenteLeitura={
                      permissoes.has('enviar_mensagens')
                        ? undefined
                        : deCastigo
                          ? 'Você está de castigo: não dá para escrever até ele acabar.'
                          : 'Seu cargo não permite enviar mensagens nos canais.'
                    }
                    aoRenomear={renomearCanal}
                    aoRemover={removerCanal}
                    usuarios={usuarios}
                    servidorUrl={servidorUrl}
                    api={api}
                    aoEnviar={enviarNoCanal}
                    euId={usuario.id}
                    aoEditarMensagem={editarMensagem}
                    aoApagarMensagem={apagarMensagem}
                    aoReagirMensagem={reagirMensagem}
                    aoFixarMensagem={recursos.fixar && permissoes.has('fixar_mensagens') ? fixarMensagem : undefined}
                    klipy={klipy}
                    aoDigitar={(canalId) => conexaoRef.current?.avisarDigitando({ canalId })}
                    silenciada={canalAtivo !== null && silenciadasAqui.includes(`c:${canalAtivo}`)}
                    podeMencionarTodos={permissoes.has('mencionar_todos')}
                    aoSilenciar={canalAtivo !== null ? (sim) => silenciarConversa(`c:${canalAtivo}`, sim) : undefined}
                  />
                )}
              </main>
            </ContextoPrevia.Provider>

            {/* Configurações numa janela sobre o app (seções à esquerda); fecha com Esc ou no X. */}
            {configAberta && !oculta && (
              <TelaConfiguracoes
                key={configChave}
                audio={audio}
                aoMudarAudio={mudarAudio}
                aoTestarSom={testarSom}
                atalhos={atalhos}
                aoMudarAtalhos={mudarAtalhos}
                atalhosSons={{
                  valor: atalhosSons,
                  servidor: servidorUrl,
                  sonsDoServidor: sons.map((s) => ({ id: s.id, nome: s.nome })),
                  meusSons: pontos?.audiosIds !== undefined ? audiosLoja.map((a) => ({ id: a.id, nome: a.nome })) : [],
                  aoMudar: mudarAtalhosSons,
                }}
                aoCapturar={pausarAtalhos}
                sons={prefSons}
                aoMudarSons={mudarSons}
                notificacoes={notif}
                aoMudarNotificacoes={mudarNotificacoes}
                tema={tema}
                aoMudarTema={mudarTema}
                aoFechar={aoFechar}
                aoMudarAoFechar={mudarAoFechar}
                atividade={prefAtividade}
                aoMudarAtividade={mudarAtividade}
                tela={telaPrefs}
                aoMudarTela={mudarTela}
                qualidadesTela={qualidadesPermitidas(usuario.cargo, permissoes, valesDe(pontos))}
                comLoja={pontos !== null}
                temasLiberados={pontos ? (pontos.tudoLiberado ? TEMAS_LOJA : pontos.temas) : undefined}
                aoAbrirLoja={() => {
                  setConfigAberta(null);
                  setVista('loja');
                }}
                secaoInicial={configAberta ?? 'voz'}
                conta={
                  <>
                    <TelaPerfil usuario={usuario} servidorUrl={servidorUrl} api={api} aoAtualizar={acoes.atualizarUsuario} />
                    <SegurancaConta api={api} copiar={(t) => ponte().areaTransferencia.copiar(t)} />
                    {api.sessoes && api.desconectarSessao && <AparelhosConectados api={{ sessoes: api.sessoes, desconectarSessao: api.desconectarSessao }} />}
                  </>
                }
                novidades={
                  <>
                    <ProcurarAtualizacao atualizacao={ponte().atualizacao} versaoAtual={ponte().versao} />
                    <NotasDasVersoes versaoAtual={ponte().versao} />
                  </>
                }
                aoVoltar={() => setConfigAberta(null)}
              />
            )}

            {!oculta && avisoEnvio && (
              <AvisoEnvio
                key={avisoEnvio.id}
                aviso={avisoEnvio}
                restantes={avisosAbertos.length - 1}
                aoFechar={() => {
                  avisosFechados.add(chaveAvisoEnvio(avisoEnvio.id));
                  acoes.fecharAvisoEnvio(avisoEnvio.id);
                  // Sem rede, o aviso só volta na próxima entrada.
                  void api.marcarEnvioVisto?.(avisoEnvio.id).catch(() => undefined);
                }}
              />
            )}
            {seletorTela && (
              <SeletorTela
                listar={ponte().captura?.fontes ?? (async () => [])}
                audioDisponivel={ponte().captura?.audioDisponivel ?? { disponivel: false }}
                audioPadrao={telaPrefs.audio ?? true}
                qualidades={qualidadesPermitidas(usuario.cargo, permissoes, valesDe(pontos))}
                comLoja={pontos !== null}
                qualidadePadrao={telaPrefs.qualidade}
                aoEscolher={(f, a, q) => {
                  // Lembra a escolha do som para a próxima vez.
                  const lembrar = somParaLembrar(ponte().captura ?? { audioDisponivel: { disponivel: false } }, a, telaRef.current.audio);
                  if (lembrar !== undefined) mudarTela({ ...telaRef.current, audio: lembrar });
                  void transmitirTela(f, a, q);
                }}
                aoCancelar={fecharSeletorTela}
              />
            )}
            <aside className="coluna-direita">
              {painelDireito === 'busca' && chaveAberta ? (
                <PainelBusca
                  key={chaveAberta}
                  conversa={chaveAberta.startsWith('d:') ? { dmId: Number(chaveAberta.slice(2)) } : { canalId: Number(chaveAberta.slice(2)) }}
                  termo={buscaPedida.termo}
                  pedido={buscaPedida.vez}
                  buscar={(p) => api.buscar(p)}
                  usuarios={pessoas}
                  canais={canais}
                  aoAbrir={(m) => {
                    // Resultado de outra conversa: abre ela e vai até a mensagem quando carregar.
                    if (m.dmId !== null) {
                      acoes.abrirDm(m.dmId);
                      acoes.pedirIrAte(chaveDm(m.dmId), m.id);
                    } else if (m.canalId !== null) {
                      acoes.abrirCanal(m.canalId);
                      acoes.pedirIrAte(chaveCanal(m.canalId), m.id);
                    }
                    setVista('canal');
                  }}
                  aoFechar={() => setPainelDireito('membros')}
                />
              ) : painelDireito === 'fixadas' && chaveAberta ? (
                <PainelFixadas
                  fixadas={fixadasAbertas}
                  erro={erroFixadas}
                  usuarios={new Map(pessoas.map((u) => [u.id, u]))}
                  aoDesafixar={chaveAberta.startsWith('d:') || permissoes.has('fixar_mensagens') ? (id) => fixarMensagem(id, false) : undefined}
                  aoIr={(id) => acoes.pedirIrAte(chaveAberta, id)}
                  aoFechar={() => setPainelDireito('membros')}
                />
              ) : (
                <>
                  <h2 className="subtitulo">Membros — {usuarios.length}</h2>
                  {/* RF-37: online/ausente primeiro, depois offline; cada um com a bolinha de status. */}
                  <ul className="lista-membros" aria-label="Membros">
                    {membrosPorStatus.map((item) =>
                      'grupo' in item ? (
                        <li key={item.grupo} className="grupo-membros" aria-hidden="true">
                          {item.grupo}
                        </li>
                      ) : (
                        <li
                          key={item.u.id}
                          aria-label={`${item.u.nomeExibicao}, ${TEXTO_STATUS[item.status]}`}
                          className={item.fundo ? 'com-fundo' : undefined}
                          style={item.fundo ? ({ '--fundo-membro': item.fundo } as CSSProperties) : undefined}
                          onContextMenu={(e) => {
                            e.preventDefault();
                            abrirMenuPessoa(item.u.id, e.clientX, e.clientY);
                          }}
                        >
                          <button
                            type="button"
                            className="membro-abrir"
                            aria-label={`Perfil de ${item.u.nomeExibicao}`}
                            onClick={(e) => abrirPerfil(item.u.id, e.currentTarget)}
                          >
                            <span className="avatar-com-status">
                              <Avatar usuario={item.u} servidorUrl={servidorUrl} tamanho={28} />
                              <StatusPonto status={item.status} />
                            </span>
                            <span className="nome-membro" style={cargoVisivel(item.u) ? { color: cargoVisivel(item.u)!.cor } : undefined}>
                              {item.u.nomeExibicao}
                            </span>
                          </button>
                          {atividades[item.u.id] && (
                            <span className="atividade-membro" title={textosAtividade(atividades[item.u.id]).join('\n')}>
                              {textosAtividade(atividades[item.u.id])[0]}
                            </span>
                          )}
                          {item.u.cargo === 'admin' && <span className="selo">admin</span>}
                          {item.u.castigoAte && item.u.castigoAte > Date.now() && (
                            <span
                              className="selo selo-castigo"
                              title={`De castigo até ${new Date(item.u.castigoAte).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`}
                            >
                              castigo
                            </span>
                          )}
                          {cargoVisivel(item.u) && (
                            <span className="selo selo-funcao" style={{ color: cargoVisivel(item.u)!.cor, borderColor: cargoVisivel(item.u)!.cor }}>
                              {cargoVisivel(item.u)!.nome}
                            </span>
                          )}
                          {item.u.id !== usuario.id && (
                            <button
                              type="button"
                              className="icone conversar"
                              aria-label={`Conversar com ${item.u.nomeExibicao}`}
                              title="Mensagem direta"
                              onClick={() => conversarCom(item.u.id)}
                            >
                              <Icone nome="carta" tamanho={16} />
                            </button>
                          )}
                        </li>
                      ),
                    )}
                  </ul>
                </>
              )}
            </aside>
          </div>
        </ContextoPerfil.Provider>
      </ContextoConvite.Provider>
    </div>
  );
}
