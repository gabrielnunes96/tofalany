import { ATALHOS_PADRAO, type Atalhos, type AtalhosSons } from './atalhos.js';
import type { LarguraColunas, PastaServidores } from './organizar.js';
import type { AvisoEnvioDto } from './envios.js';
import type { AudioLojaDto, LojaEstadoDto, RegrasBonusDto } from './loja.js';
/** Tempo máximo do teste de conexão com o servidor (RF-1). */
export const TEMPO_TESTE_SERVIDOR_MS = 5000;

/** Identificador devolvido por GET /api/servidor para o app reconhecer um servidor ToFalany. */
export const APP_ID = 'tofalany';

/** Resposta de GET /api/servidor (público). */
export interface ServidorInfo {
  app: typeof APP_ID;
  nome: string;
  versao: string;
  contas: number;
  limiteContas: number;
}

/** Resposta de GET /api/saude. */
export interface SaudeInfo {
  /** O servidor e o banco respondem (o chat funciona mesmo com a mídia fora, RNF de estabilidade). */
  ok: boolean;
  sqlite: boolean;
  /** LiveKit: respondendo, fora do ar, ou não configurado neste servidor. */
  livekit: 'ok' | 'fora' | 'sem_config';
}

export type Cargo = 'admin' | 'membro';

export interface UsuarioDto {
  id: number;
  usuario: string;
  nomeExibicao: string;
  cor: string;
  avatarUrl: string | null;
  cargo: Cargo;
  /** Backlog v2, item 10c: cargo personalizado (ex.: Moderador), com nome, cor e permissões; null/ausente = nenhum. */
  funcaoId?: number | null;
  /** Moderação: de castigo neste servidor até (ms); sem valor = não está. */
  castigoAte?: number | null;
  /** Mini perfil: frase curta da pessoa (sem valor = não escreveu). */
  sobreMim?: string;
  /** Mini perfil: fundo do cartão; null = sem fundo (servidor novo); ausente = servidor antigo, sem a função. */
  fundo?: FundoPerfil | null;
  /** Mini perfil: quando entrou neste servidor (AAAA-MM-DD); só para membros do servidor da conexão. */
  membroDesde?: string;
}

/** Fundo do cartão: uma ou duas cores (degradê) e, se a pessoa enviou, a imagem (animada ou não) e a miniatura parada. */
export interface FundoPerfil {
  cores?: [string] | [string, string];
  url?: string;
  miniUrl?: string;
}

/** GET /api/usuarios/:id/perfil: o que as duas pessoas têm em comum (só o que quem pede já compartilha). */
export interface PerfilDto {
  emComum: { amigos: number[]; servidores: ComunidadeDto[] };
  /** Data da conta (AAAA-MM-DD), só quando as duas pessoas conversam por DM. */
  contaDesde?: string;
}

/**
 * O que um cargo libera. Básicas: o que todo membro faz (um cargo personalizado vem com elas marcadas e dá para
 * desmarcar). Extras: vêm desmarcadas. O administrador tem tudo, e só ele mexe em contas e cargos.
 */
export type Permissao =
  | 'enviar_mensagens'
  | 'enviar_anexos'
  | 'entrar_voz'
  | 'usar_camera'
  | 'transmitir_tela'
  | 'tocar_sons'
  | 'usar_toouvini'
  | 'gerenciar_canais'
  | 'apagar_mensagens'
  | 'gerenciar_convite'
  | 'gerenciar_sons'
  | 'transmitir_1080p'
  | 'transmitir_1440p'
  | 'ver_auditoria'
  | 'moderar_membros'
  | 'mencionar_todos'
  | 'fixar_mensagens'
  | 'mover_membros';

export const PERMISSOES: { id: Permissao; nome: string; descricao: string; basica?: boolean }[] = [
  { id: 'enviar_mensagens', nome: 'Enviar mensagens', descricao: 'escrever nos canais de texto', basica: true },
  { id: 'enviar_anexos', nome: 'Enviar arquivos', descricao: 'anexar imagens e arquivos nos canais', basica: true },
  { id: 'entrar_voz', nome: 'Entrar na voz', descricao: 'entrar nos canais de voz e falar', basica: true },
  { id: 'usar_camera', nome: 'Câmera', descricao: 'ligar a câmera nos canais de voz', basica: true },
  { id: 'transmitir_tela', nome: 'Transmitir a tela', descricao: 'transmitir a tela em 720p30', basica: true },
  { id: 'tocar_sons', nome: 'Soundboard', descricao: 'tocar os sons do soundboard', basica: true },
  { id: 'usar_toouvini', nome: 'ToOuvini', descricao: 'pedir música ao bot (/play, /next…)', basica: true },
  { id: 'gerenciar_canais', nome: 'Gerenciar canais', descricao: 'remover e reordenar canais de texto e de voz' },
  { id: 'apagar_mensagens', nome: 'Apagar mensagens', descricao: 'apagar mensagens dos outros nos canais' },
  { id: 'gerenciar_convite', nome: 'Gerenciar convite', descricao: 'ver e trocar o código de convite' },
  { id: 'gerenciar_sons', nome: 'Gerenciar sons', descricao: 'cadastrar, trocar e remover sons do soundboard' },
  { id: 'transmitir_1080p', nome: 'Transmitir em 1080p', descricao: 'transmitir a tela em 720p60, 1080p30 e 1080p60' },
  { id: 'transmitir_1440p', nome: 'Transmitir em 2K', descricao: 'transmitir a tela em 1440p60 (se o monitor tiver)' },
  { id: 'ver_auditoria', nome: 'Ver auditoria', descricao: 'ver o registro de entradas, saídas e ações' },
  { id: 'moderar_membros', nome: 'Moderar membros', descricao: 'pôr de castigo, expulsar e banir (não vale para administradores)' },
  { id: 'mencionar_todos', nome: 'Mencionar @todos', descricao: 'marcar todo mundo do canal com @todos (notifica todos)' },
  { id: 'fixar_mensagens', nome: 'Fixar mensagens', descricao: 'fixar e desafixar mensagens nos canais' },
  { id: 'mover_membros', nome: 'Mover membros', descricao: 'mover quem está em chamada para outra sala de voz e desconectar da chamada' },
];

/** O que todo membro sem cargo personalizado faz (e o que um cargo novo traz marcado). */
export const PERMISSOES_BASICAS: Permissao[] = PERMISSOES.filter((p) => p.basica).map((p) => p.id);

/** Backlog v2, item 10c: cargo personalizado. */
export interface FuncaoDto {
  id: number;
  nome: string;
  /** Cor do nome de quem tem o cargo (#rrggbb). */
  cor: string;
  permissoes: Permissao[];
}

/** O que alguém pode fazer: administrador tudo; com cargo personalizado, o que ele libera; sem, as básicas. */
export function permissoesDe(
  usuario: Pick<UsuarioDto, 'cargo' | 'funcaoId' | 'castigoAte'> | undefined,
  funcoes: FuncaoDto[],
  agora: number = Date.now(),
): Set<Permissao> {
  if (!usuario) return new Set();
  if (usuario.cargo === 'admin') return new Set(PERMISSOES.map((p) => p.id));
  const funcao = usuario.funcaoId ? funcoes.find((f) => f.id === usuario.funcaoId) : undefined;
  const todas = new Set(funcao ? funcao.permissoes : PERMISSOES_BASICAS);
  // De castigo: não participa (mensagens, voz, câmera, tela, sons, ToOuvini) até acabar.
  if (usuario.castigoAte && usuario.castigoAte > agora) for (const p of PERMISSOES_SEM_CASTIGO) todas.delete(p);
  return todas;
}

/** Visão do administrador: inclui contas removidas (para a auditoria). */
export interface UsuarioAdminDto extends UsuarioDto {
  removido: boolean;
  /** Tem autenticação em dois fatores ligada (servidor antigo não manda). */
  doisFatores?: boolean;
}

/** Backlog v2, item 10b: prévia de um link do chat (buscada pelo servidor; a imagem vem embutida). */
export interface PreviaLink {
  url: string;
  tipo: 'pagina' | 'youtube';
  site?: string;
  titulo?: string;
  descricao?: string;
  /** Miniatura reduzida, como data:image/webp. */
  imagem?: string;
  /** Só no YouTube: o vídeo para o player. */
  videoId?: string;
}

/** Backlog v2, item 3: código de redefinição de senha gerado pelo administrador. */
export interface RedefinicaoDto {
  codigo: string;
  /** Quando deixa de valer (ms desde 1970). */
  expiraEm: number;
}

/** Backlog v2, item 3: "Esqueci a senha" com o código recebido do administrador. */
export interface RedefinirSenhaRequest {
  usuario: string;
  codigo: string;
  senha: string;
}

export interface ConviteDto {
  codigo: string;
  link: string;
}

export interface AtualizarPerfilRequest {
  nomeExibicao?: string;
  cor?: string;
  /** Mini perfil: vazio tira. */
  sobreMim?: string;
  /** Mini perfil: uma ou duas cores (#rrggbb); null tira. */
  fundoCores?: string[] | null;
}

export interface CadastroRequest {
  convite: string;
  usuario: string;
  senha: string;
  /** celular: nome do aparelho (ver LoginRequest). */
  aparelho?: string;
}

export interface LoginRequest {
  usuario: string;
  senha: string;
  /** Autenticação em dois fatores: código do app (6 dígitos) ou de recuperação (XXXX-XXXX), quando a conta tem. */
  codigo?: string;
  /** celular: nome do aparelho, para "Aparelhos conectados" (ex.: "Windows", "Android"). */
  aparelho?: string;
}

/** celular (RN-4, RN-1 v2): o que avisa por push (fica no servidor; o resto das preferências é de cada aparelho). */
export interface PreferenciasAvisoDto {
  mensagens: boolean;
  chamados: boolean;
  /** Conversas silenciadas: "c:<id>" (canal) ou "d:<id>" (DM). */
  silenciadas: string[];
}

/** celular (RN-3): resumo que o app busca depois do aviso sem conteúdo e mostra como notificação. */
export interface ResumoPushDto {
  id: string;
  em: number;
  tipo: 'mensagem' | 'chamado';
  /** Quem mandou ou chamou. */
  porNome: string;
  /** Mensagem: começo do texto (até 100 caracteres). Chamado: nome da sala. */
  texto: string;
  /** Onde: nome do canal (#papo) ou "Conversa direta"; no chamado, a sala. */
  onde: string;
  /** Servidor (para abrir no lugar certo). */
  comunidadeId?: number;
  conversa?: string;
  mensagemId?: number;
  canalVozId?: number;
}

/** celular (RN-12): uma sessão da conta, vista em "Aparelhos conectados". */
export interface SessaoAparelhoDto {
  /** Identificador opaco (não é o token). */
  id: string;
  aparelho: string | null;
  criadoEm: number;
  vistoEm: number;
  /** É a sessão deste aparelho. */
  atual: boolean;
}

/** Autenticação em dois fatores da minha conta. */
export interface DoisFatoresDto {
  ativo: boolean;
  /** Códigos de recuperação ainda não usados. */
  codigosRestantes: number;
}

/** Configuração começando: o segredo (para digitar à mão) e o endereço do QR code. */
export interface InicioDoisFatoresDto {
  segredo: string;
  otpauth: string;
}

export interface SessaoResponse {
  token: string;
  usuario: UsuarioDto;
}

/** Códigos de erro da API; o corpo de erro é { erro, mensagem }. */
export type CodigoErro =
  | 'dados_invalidos'
  | 'voz_indisponivel'
  | 'musica_indisponivel'
  | 'gif_indisponivel'
  | 'assinatura_invalida'
  | 'convite_invalido'
  | 'codigo_invalido'
  | 'usuario_em_uso'
  | 'limite_contas'
  | 'credenciais_invalidas'
  | 'muitas_tentativas'
  | 'nao_autenticado'
  | 'nao_encontrado'
  | 'sem_permissao'
  | 'ultimo_admin'
  | 'limite_sons'
  | 'limite_cargos'
  | 'nao_membro'
  | 'limite_servidores'
  | 'som_longo'
  | 'arquivo_grande'
  | 'formato_invalido'
  | 'saldo_insuficiente'
  | 'item_invalido'
  | 'item_ja_comprado'
  | 'tudo_liberado'
  | 'limite_diario'
  | 'limite_pendentes'
  | 'ja_decidido'
  | 'escudo_guardado'
  | 'sem_vitima'
  | 'codigo_2fa_necessario'
  | 'codigo_2fa_invalido'
  | 'ja_membro'
  | 'nao_convidavel'
  | 'atualizacao_indisponivel'
  | 'limite_fixadas'
  | 'erro_interno';

export interface ErroApi {
  erro: CodigoErro;
  mensagem: string;
}

/** RF-17, RF-18, RF-20: áudio guardado por máquina (RN-14). */
export interface PreferenciasAudio {
  /** deviceId do microfone; null = padrão do sistema. */
  entradaId: string | null;
  /** deviceId da saída; null = padrão do sistema. */
  saidaId: string | null;
  /** Supressão de ruído: RNNoise (forte); se não carregar, a do Chromium (básica). */
  supressaoRuido: boolean;
  cancelamentoEco: boolean;
  ganhoAutomatico: boolean;
  /** Sensibilidade da detecção de voz em dBFS (-100 a 0): abaixo disso não transmite. */
  sensibilidadeDb: number;
  /** RF-14: detecção de voz (padrão) ou push-to-talk. */
  modoMicrofone: 'deteccao' | 'ptt';
  /** volume-da-voz, RF-1: nivelamento da voz enviada (compressor), ligado por padrão. */
  nivelarVoz: boolean;
  /** volume-da-voz, RF-3: ganho do microfone (0,5 a 3 = 50% a 300%), depois do nivelamento. */
  ganhoMicrofone: number;
  /** volume-da-voz, RF-4: volume da chamada para quem ouve (0 a 2), multiplica o de cada pessoa (total até 200%). */
  volumeChamada: number;
}

export const AUDIO_PADRAO: PreferenciasAudio = {
  entradaId: null,
  saidaId: null,
  supressaoRuido: true,
  cancelamentoEco: true,
  // Desligado por padrão: o ganho automático do navegador sobe e desce o volume da voz (pedido do usuário, 07/11).
  ganhoAutomatico: false,
  sensibilidadeDb: -50,
  modoMicrofone: 'deteccao',
  nivelarVoz: true,
  ganhoMicrofone: 1,
  volumeChamada: 1,
};

/** Configurações guardadas por máquina (RN-14). */
export interface ConfiguracoesLocais {
  servidorUrl: string | null;
  audio: PreferenciasAudio;
  /** RF-15: atalhos globais (PTT, mute, deafen). */
  atalhos: Atalhos;
  /** atalhos-de-sons: um atalho por som (do servidor, por servidor; de "Meus sons", em todos). */
  atalhosSons?: AtalhosSons;
  /** RF-19, RF-38: volume e silêncio de cada pessoa, por servidor (chave = URL do servidor). */
  pessoas: Record<string, PreferenciasPessoas>;
  /** RF-21, RF-41: sons que dá para desligar. */
  sons: PreferenciasSons;
  /** RF-39, RF-40, RF-41: notificações deste computador (RN-27). */
  notificacoes: PreferenciasNotificacoes;
  /** RF-28, R-3: qualidade padrão da transmissão (admin escolhe a própria) e codec. */
  tela: PreferenciasTela;
  /** Backlog v2, 1e: versão antiga da escolha (true = bandeja, false = sair); vale enquanto não houver `aoFechar`. */
  fecharParaBandeja?: boolean;
  /** O que fazer ao fechar a janela: perguntar (padrão), ir para a bandeja ou fechar o app. */
  aoFechar?: AcaoFechar;
  /** Backlog v2, item 7: servidores em que a pessoa entrou (a coluna à esquerda). */
  servidores?: ServidorConhecido[];
  /** Backlog v2, item 10: partes da tela escondidas. */
  ocultos?: PartesOcultas;
  /** organizar-a-tela: largura das colunas de canais e de membros. */
  colunas?: LarguraColunas;
  /** organizar-a-tela: pastas da coluna de servidores (a ordem é a de `servidores`). */
  pastas?: PastaServidores[];
  /** Backlog v2, item 9: tema da interface (padrão: neon). */
  tema?: Tema;
  /** Backlog v2, item 2: status escolhido em cada servidor (chave = URL do servidor). */
  statusEscolhido?: Record<string, EscolhaStatus>;
  /** Atividade: mostrar o jogo e a música do Spotify. Desligado até a pessoa ligar. */
  atividade?: PreferenciasAtividade;
  /** Versão cujas notas ("Novidades") a pessoa já viu. */
  novidadesVistas?: string;
}

/** celular (RN-11) e chamar-tocando: alguém na voz está chamando para a sala dele. */
export interface ChamadoVozDto {
  porId: number;
  porNome: string;
  canalVozId: number;
  canalNome: string;
  /** chamar-tocando: identifica o chamado (responder, fim); servidor antigo não manda. */
  id?: string;
  /** Quanto tempo o chamado fica aberto (o app para o toque sozinho depois disso). */
  segundos?: number;
}

/** Por que o chamado acabou: atendido, recusado, cancelado por quem chamou, ou sem resposta no tempo. */
export type MotivoFimChamado = 'atendido' | 'recusado' | 'cancelado' | 'tempo';

export interface FimChamadoDto {
  id: string;
  motivo: MotivoFimChamado;
  /** Nome de quem foi chamado (para "<nome> não atendeu"). */
  nome: string;
}

export interface PreferenciasAtividade {
  /** "Jogando X": jogos abertos pela Steam. */
  jogos: boolean;
  /** "Ouvindo X": música tocando no Spotify. */
  musica: boolean;
}

export const ATIVIDADE_PADRAO: PreferenciasAtividade = { jogos: false, musica: false };

/** O que a pessoa está fazendo agora (só o que ela escolheu mostrar). */
export interface AtividadeDto {
  jogo?: string;
  musica?: { titulo: string; artista?: string };
}

export interface PreferenciasTela {
  qualidade: QualidadeTela;
  /** R-3: H.264 (codificação por hardware comum) ou VP9. */
  codec: 'h264' | 'vp9';
  /** Incluir o áudio do sistema (a última escolha no seletor; sem valor: sim). */
  audio?: boolean;
}

export const TELA_PADRAO: PreferenciasTela = { qualidade: '720p30', codec: 'h264' };

export interface PreferenciasNotificacoes {
  /** RF-39: notificação de mensagens ligada. */
  mensagens: boolean;
  /** RF-41: som quando alguém entra ou sai do servidor. */
  entradaSaidaSom: boolean;
  /** RF-41: notificação "fulano entrou/saiu". */
  entradaSaidaAviso: boolean;
  /** RF-40: conversas silenciadas ("c:<id>"/"d:<id>") por servidor. */
  silenciadas: Record<string, string[]>;
  /** celular (RN-11): avisar quando alguém me chama para a voz (sem valor: sim). */
  chamados?: boolean;
}

export const NOTIFICACOES_PADRAO: PreferenciasNotificacoes = { mensagens: true, entradaSaidaSom: true, entradaSaidaAviso: true, silenciadas: {} };

/** Volume (0 a 2 = 0 a 200%) e silêncio de cada pessoa num servidor (só neste computador, RN-26). */
export interface PreferenciasPessoas {
  volumes: Record<string, number>;
  silenciados: number[];
}

export interface PreferenciasSons {
  /** Sons de entrar e sair do canal de voz e de mute/desmute (RF-21). */
  voz: boolean;
  /** RF-24: volume local do soundboard (0 a 1; 0 = não ouvir). */
  soundboard: number;
  /** video-teatro-cameras-e-sons (RN-9): sons da transmissão, cada um desligável (padrão: ligados). */
  telaAbrir: boolean;
  telaFechar: boolean;
  assistirComecar: boolean;
  assistirParar: boolean;
}

export const SONS_PADRAO: PreferenciasSons = { voz: true, soundboard: 0.8, telaAbrir: true, telaFechar: true, assistirComecar: true, assistirParar: true };

export const CONFIGURACOES_PADRAO: ConfiguracoesLocais = {
  servidorUrl: null,
  audio: AUDIO_PADRAO,
  atalhos: ATALHOS_PADRAO,
  pessoas: {},
  sons: SONS_PADRAO,
  notificacoes: NOTIFICACOES_PADRAO,
  tela: TELA_PADRAO,
};

/** Backlog v2, item 7: servidor da coluna à esquerda (o nome vem do próprio servidor). */
export interface ServidorConhecido {
  url: string;
  nome?: string;
  /** Endereço completo da imagem do servidor, se tiver. */
  icone?: string;
}

/** Backlog v2, item 10: canais (coluna da esquerda), membros (da direita) e câmeras escondidos. */
export interface PartesOcultas {
  canais: boolean;
  membros: boolean;
  cameras: boolean;
}

/** Backlog v2, item 9: temas (o nome na tela fica no app). Os de loja (pontos-e-loja) só para quem comprou. */
export type TemaGratis = 'neon' | 'breu' | 'aurora';
export type TemaLoja = 'cinzas' | 'arcano' | 'gibi';
export type Tema = TemaGratis | TemaLoja;
export const TEMAS_GRATIS: TemaGratis[] = ['neon', 'breu', 'aurora'];
export const TEMAS_LOJA: TemaLoja[] = ['cinzas', 'arcano', 'gibi'];
export const TEMAS: Tema[] = [...TEMAS_GRATIS, ...TEMAS_LOJA];

/** Por que o servidor encerrou a conexão em tempo real de uma sessão. */
export type MotivoRevogacao = 'saiu' | 'sessao_invalida' | 'conta_removida' | 'fora_do_servidor' | 'expulso' | 'banido';

/** Moderação: o que a pessoa participa enquanto está de castigo deixa de valer (no servidor do castigo). */
export const PERMISSOES_SEM_CASTIGO: Permissao[] = [
  'enviar_mensagens',
  'enviar_anexos',
  'entrar_voz',
  'usar_camera',
  'transmitir_tela',
  'tocar_sons',
  'usar_toouvini',
  'fixar_mensagens', 'mover_membros',
];
/** Durações do castigo oferecidas no app, em minutos (o servidor aceita de 1 minuto a 28 dias). */
export const DURACOES_CASTIGO = [
  { minutos: 1, texto: '1 minuto' },
  { minutos: 5, texto: '5 minutos' },
  { minutos: 10, texto: '10 minutos' },
  { minutos: 60, texto: '1 hora' },
  { minutos: 1440, texto: '1 dia' },
  { minutos: 10080, texto: '1 semana' },
] as const;
export const CASTIGO_MAX_MINUTOS = 40_320;
export const MOTIVO_MODERACAO_MAX = 300;

export interface BanimentoDto {
  usuario: Pick<UsuarioDto, 'id' | 'nomeExibicao' | 'usuario' | 'cor' | 'avatarUrl'>;
  motivo: string | null;
  em: number;
  porNome: string | null;
}

/** Esquema do link que abre o app (RF-1a): tofalany://convite?servidor=<url>&codigo=<código>. */
export const ESQUEMA_LINK = 'tofalany';

export type TipoCanal = 'texto' | 'voz';

export interface CanalDto {
  id: number;
  tipo: TipoCanal;
  nome: string;
  posicao: number;
}

export type TipoAnexo = 'imagem' | 'documento';

export interface AnexoDto {
  id: string;
  /** Caminho no servidor (/files/<id>), relativo à URL do servidor. */
  url: string;
  tipo: TipoAnexo;
  nome: string;
  bytes: number;
  largura: number | null;
  altura: number | null;
}

/** Onde a mensagem vive: um canal de texto ou uma conversa direta (DM). */
export type Destino = { canalId: number } | { dmId: number };

/** Conversa direta entre a pessoa logada e `outroId` (RN-18: só os dois veem). */
export interface DmDto {
  id: number;
  outroId: number;
  /** Momento da última mensagem (ou da criação), para ordenar a lista. */
  ultimaEm: number;
}

export interface MensagemDto {
  id: number;
  canalId: number | null;
  dmId: number | null;
  autorId: number;
  /** Pode ser vazio quando a mensagem só tem anexos. */
  texto: string;
  criadaEm: number;
  editadaEm: number | null;
  anexos: AnexoDto[];
  /** Menções resolvidas pelo servidor: quem foi marcado com @usuario (ids). */
  mencoes?: number[];
  /** @todos valeu (num canal, de quem pode). */
  mencionaTodos?: boolean;
  /** Reações, na ordem em que cada emoji foi usado pela primeira vez (só quando há). */
  reacoes?: ReacaoDto[];
  /** A mensagem responde a outra do mesmo canal ou DM (só quando é resposta). */
  resposta?: RespostaDto;
  /** GIF escolhido na busca (só quando há). O `texto` termina com o endereço dele, para os apps antigos verem o link. */
  gif?: GifDto;
  /**
   * chat-fixar-e-buscar: linha de sistema "fulano fixou uma mensagem" (o autor é quem fixou). Gerada pelo servidor,
   * não se edita, não se responde e não conta como não lida. Os apps antigos mostram o `texto` como mensagem comum.
   */
  fixou?: { mensagemId: number; apagada: boolean };
}

/** chat-fixar-e-buscar: uma mensagem fixada numa conversa (GET /api/canais|dms/:id/fixadas). */
export interface FixadaDto {
  mensagem: MensagemDto;
  /** Quem fixou (nulo se a conta foi removida). */
  fixadaPor: number | null;
  fixadaEm: number;
}

/** chat-fixar-e-buscar: onde a busca procura. */
export type OndeBuscar = 'conversa' | 'servidor' | 'dms';

/** Corpo de POST /api/busca. */
export interface PedidoBusca {
  q?: string;
  onde: OndeBuscar;
  canalId?: number;
  dmId?: number;
  autorId?: number;
  comAnexo?: boolean;
  comGif?: boolean;
  /** Paginação: só mensagens com id menor (o id do último resultado da página anterior). */
  antes?: number;
}

/** Um resultado da busca: a mensagem e os trechos achados no texto ([início, fim) em índices do `texto`). */
export interface ResultadoBusca {
  mensagem: MensagemDto;
  destaques: [number, number][];
}

export interface RespostaBusca {
  resultados: ResultadoBusca[];
  mais: boolean;
}

/** Um GIF da Klipy numa mensagem: o endereço na Klipy (nada é guardado no servidor), o tamanho e a descrição. */
export interface GifDto {
  slug: string;
  url: string;
  largura: number;
  altura: number;
  descricao: string;
}

/** Resposta de GET /api/gif/config (204 quando a busca está desligada). `cliente` identifica a pessoa na Klipy sem revelar a conta. */
export interface GifConfig {
  chave: string;
  base: string;
  cliente: string;
}

/** O começo da original de uma resposta, ou só o id quando ela foi apagada. */
export type RespostaDto =
  | { id: number; apagada: true }
  | {
      id: number;
      apagada?: false;
      autorId: number;
      /** Primeira linha, até 100 caracteres (vazio quando a original só tem anexo). */
      trecho: string;
      soAnexo?: true;
    };

/** Um emoji e quem reagiu com ele. */
export interface ReacaoDto {
  emoji: string;
  usuarios: number[];
}

export interface PaginaMensagens {
  /** Da mais antiga para a mais nova. */
  mensagens: MensagemDto[];
  /** true quando não há mensagens mais antigas. */
  fim: boolean;
  /**
   * chat-fixar-e-buscar: só nas páginas `em` (janela em volta de uma mensagem) e `depois` (para baixo):
   * true quando não há mensagens mais novas (a página chegou ao fim da conversa).
   */
  fimDepois?: boolean;
}

/** Som do soundboard (RF-22). */
export interface SomDto {
  id: number;
  nome: string;
  /** Caminho no servidor (/files/<id>), relativo à URL do servidor. */
  url: string;
  duracaoMs: number;
}

/** RF-37, RN-25: status calculado de cada pessoa. */
export type StatusPessoa = 'online' | 'ausente' | 'naoIncomodar' | 'offline';
/** Status visível de quem está conectado (offline é a ausência dele). */
export type StatusVisivel = Exclude<StatusPessoa, 'offline'>;
/**
 * Backlog v2, item 2: o que a pessoa escolhe. "auto" segue a ociosidade (online/ausente); "invisivel" aparece
 * como offline para os outros; "naoIncomodar" silencia as notificações dela.
 */
export type EscolhaStatus = 'auto' | 'ausente' | 'naoIncomodar' | 'invisivel';
export const ESCOLHAS_STATUS: EscolhaStatus[] = ['auto', 'ausente', 'naoIncomodar', 'invisivel'];

/** RN-25: sem mexer no computador por este tempo, a pessoa fica ausente. */
export const AUSENTE_APOS_S = 600;

/** Quem está em qual canal de voz (RF-13), com mute/deafen/câmera para os ícones. */
export interface VozEstadoDto {
  usuarioId: number;
  canalVozId: number;
  mudo: boolean;
  surdo: boolean;
  camera: boolean;
}

/** O que o app informa ao entrar, mudar de estado ou sair (canalVozId null) da voz. */
export interface VozEstadoPedido {
  canalVozId: number | null;
  mudo: boolean;
  surdo: boolean;
  camera: boolean;
  /** Sessão de mídia no LiveKit (participant.sid), para o servidor reconhecer a saída certa. */
  sid?: string;
  /** mover-e-afk: a ida para a sala de AFK foi por inatividade (o servidor confere e registra). */
  motivo?: 'afk';
}

/** mover-e-afk: sala de AFK do servidor e o tempo de inatividade (minutos). */
export interface AfkDto {
  canalId: number;
  minutos: number;
}
/** Tempos de inatividade que o administrador pode escolher (RN-6). */
export const MINUTOS_AFK = [5, 10, 15, 30, 60] as const;

/** RF-26/RF-28: qualidade da transmissão de tela (membro só 720p30, RN-17), da menor para a maior. */
export type QualidadeTela = '720p30' | '720p60' | '1080p30' | '1080p60' | '1440p60';
export const QUALIDADES_TELA: QualidadeTela[] = ['720p30', '720p60', '1080p30', '1080p60', '1440p60'];

/** RF-28/RN-17: dimensões máximas de cada qualidade (o servidor confere a faixa publicada). */
export const DIMENSOES_TELA: Record<QualidadeTela, { largura: number; altura: number; quadros: number }> = {
  '720p30': { largura: 1280, altura: 720, quadros: 30 },
  '720p60': { largura: 1280, altura: 720, quadros: 60 },
  '1080p30': { largura: 1920, altura: 1080, quadros: 30 },
  '1080p60': { largura: 1920, altura: 1080, quadros: 60 },
  '1440p60': { largura: 2560, altura: 1440, quadros: 60 },
};

/** RN-17: o que cada cargo pode escolher. */
/** Qualidades que a permissão "Transmitir em 1080p" libera (além de 720p30). */
const QUALIDADES_1080P: readonly QualidadeTela[] = ['720p60', '1080p30', '1080p60'];
/**
 * Qualidades liberadas: 720p30 com "Transmitir a tela"; "Transmitir em 1080p" libera 720p60, 1080p30 e 1080p60;
 * "Transmitir em 2K", 1440p60; administrador, todas. `vales`: qualidades extras dos vales ativos da loja (somam).
 */
export const qualidadesPermitidas = (cargo: Cargo, permissoes: ReadonlySet<Permissao> = new Set(), vales: readonly QualidadeTela[] = []): QualidadeTela[] => {
  if (cargo === 'admin') return QUALIDADES_TELA;
  return QUALIDADES_TELA.filter(
    (q) =>
      q === '720p30' ||
      vales.includes(q) ||
      (QUALIDADES_1080P.includes(q) && permissoes.has('transmitir_1080p')) ||
      (q === '1440p60' && permissoes.has('transmitir_1440p')),
  );
};

/** RN-10: quem transmite em cada canal de voz. */
/** Quantas pessoas transmitem a tela ao mesmo tempo num canal de voz (cada uma a sua). */
export const LIMITE_TELAS_POR_CANAL = 4;

export interface TransmissaoDto {
  canalVozId: number;
  usuarioId: number;
  qualidade: QualidadeTela;
  /** Quem está assistindo agora (servidor antigo não manda). */
  espectadores?: number[];
}

/** Sala do LiveKit de um canal de voz. */
export const salaLivekit = (canalVozId: number) => `voz-${canalVozId}`;

/** Resposta de POST /api/livekit/token. */
export interface TokenVozResponse {
  url: string;
  token: string;
}

/** Resposta (ack) dos eventos cliente → servidor. */
export type Ack<T = undefined> = (resposta: { ok: true; valor: T } | { ok: false; erro: string }) => void;

/** Retrato inicial enviado ao conectar o Socket.IO (cresce com canais, DMs, voz… nas próximas tarefas). */
export interface OlaPayload {
  /** Servidor desta conexão: nome, id (1 = principal) e quem criou (só quem criou exclui; servidor antigo não manda). */
  servidor: { nome: string; id?: number; donoId?: number | null; iconeUrl?: string | null; afk?: AfkDto | null };
  /** Link de convite vigente, que qualquer membro pode copiar (RF-1a). */
  /** Moderação: o meu castigo aqui, com o motivo (só eu recebo o motivo). */
  meuCastigo?: { ate: number; motivo: string | null } | null;
  /** Atividade de quem está online e mostra (jogo, música). */
  atividades?: Record<string, AtividadeDto>;
  convite: { link: string };
  eu: UsuarioDto;
  usuarios: UsuarioDto[];
  /** Backlog v2, item 10c: cargos personalizados do servidor (servidor antigo não manda). */
  funcoes?: FuncaoDto[];
  canais: CanalDto[];
  dms: DmDto[];
  sons: SomDto[];
  /** RF-13: quem está em cada canal de voz. */
  voz: VozEstadoDto[];
  /** RN-10: transmissões de tela ativas. */
  transmissoes: TransmissaoDto[];
  /** RF-37: quem não está offline (id → online/ausente). */
  presencas: Record<string, StatusVisivel>;
  /** RF-12: mensagens não lidas por conversa ("c:<id>" / "d:<id>"), só as que têm alguma. */
  naoLidas: Record<string, number>;
  /** Backlog v2, item 14: o que o bot de música toca em cada canal de voz (servidor antigo não manda). */
  musica?: EstadoMusica[];
  /** Amizades da conta (valem em todos os servidores da instalação) e quem são essas pessoas. */
  amizades?: AmizadeDto[];
  /** Pessoas das amizades e das conversas diretas que não são membros deste servidor (nome, cor, avatar). */
  conhecidos?: UsuarioDto[];
  /** Pontos e loja: saldo e itens da conta (servidor antigo não manda; sem ele, o app esconde a loja). */
  loja?: LojaEstadoDto;
  /** audios-na-loja: áudios da conta para o "Meus sons" (administrador da instalação: todos). */
  audiosLoja?: AudioLojaDto[];
  /** O que este servidor oferece além do básico (servidor antigo não manda; sem ele, o app esconde o recurso). */
  recursos?: { fixar?: boolean; busca?: boolean; push?: boolean; chamar?: boolean; chamadoV2?: boolean; reordenarCanais?: boolean; pocoes?: boolean; envios?: boolean };
  /** explicar-bonus: números dos bônus deste servidor (o servidor novo manda sempre; ausente = servidor antigo, texto sem números). */
  regrasBonus?: RegrasBonusDto;
  /** relatar-bugs-e-melhorias (RN-6): decisões que a conta ainda não viu, da mais antiga para a mais nova (servidor antigo não manda). */
  avisosEnvios?: AvisoEnvioDto[];
  /** relatar-bugs-e-melhorias: envios à espera de decisão; só vai para o administrador da instalação. */
  enviosPendentes?: number;
}

/** Eventos servidor → cliente. */
export interface EventosServidor {
  ola: (payload: OlaPayload) => void;
  /** Pontos e loja: saldo ou itens da conta mudaram (crédito de voz ou compra), em todas as conexões dela. */
  'loja:estado': (estado: LojaEstadoDto) => void;
  /** pocoes-e-bonus (RN-18): alguém do canal roubou pontos desta conta. */
  /** larapio-premio-raro (RN-6): `premio` quando foi o prêmio raro (ausente = roubo comum ou servidor antigo). */
  'pontos:roubado': (payload: { deId: number; deNome: string; valor: number; premio?: true }) => void;
  /** relatar-bugs-e-melhorias (RN-6): um bug ou áudio desta conta foi decidido. */
  'envio:decidido': (aviso: AvisoEnvioDto) => void;
  /** relatar-bugs-e-melhorias: quantos envios esperam decisão (só para o administrador da instalação). */
  'envios:pendentes': (total: number) => void;
  /** audios-na-loja: a lista do "Meus sons" mudou (compra, cadastro, renomear, raridade). */
  'loja:audios': (audios: AudioLojaDto[]) => void;
  'sessao:revogada': (payload: { motivo: MotivoRevogacao; detalhe?: string | null }) => void;
  /** Moderação: o meu castigo neste servidor começou (com motivo) ou acabou (null). */
  'moderacao:castigo': (payload: { ate: number; motivo: string | null } | null) => void;
  /** Conta nova no servidor: aparece na lista de todos sem reconectar. */
  'usuario:criado': (usuario: UsuarioDto) => void;
  /** Perfil mudou (nome, cor, avatar, cargo). */
  'usuario:atualizado': (usuario: UsuarioDto) => void;
  /** Mini perfil: um amigo ou alguém da DM, de fora deste servidor, mudou o perfil (só nome, cor, foto e mini perfil). */
  'conhecido:atualizado': (usuario: UsuarioDto) => void;
  /** Código de convite trocado: o link copiável muda para todos. */
  'convite:atualizado': (convite: { link: string }) => void;
  'canal:criado': (canal: CanalDto) => void;
  'canal:renomeado': (canal: CanalDto) => void;
  'canal:removido': (payload: { id: number }) => void;
  /** reordenar-canais: a lista inteira do tipo, já com as posições 1..n. */
  'canal:reordenados': (payload: { tipo: TipoCanal; canais: CanalDto[] }) => void;
  'mensagem:nova': (mensagem: MensagemDto) => void;
  'mensagem:editada': (mensagem: MensagemDto) => void;
  'mensagem:apagada': (payload: { id: number; canalId: number | null; dmId: number | null }) => void;
  /** As reações de uma mensagem mudaram: a lista inteira (vale repetir; chega para quem vê a conversa). */
  'mensagem:reacoes': (payload: { id: number; canalId: number | null; dmId: number | null; reacoes: ReacaoDto[] }) => void;
  /** chat-fixar-e-buscar: uma mensagem foi fixada ou desafixada (`por` = quem fez). */
  'fixadas:mudou': (payload: { canalId: number | null; dmId: number | null; mensagemId: number; fixada: boolean; por: number }) => void;
  /** Alguém está digitando no canal ou na DM (não chega para quem digita; DM só para o outro participante). */
  digitando: (payload: { canalId: number | null; dmId: number | null; usuarioId: number }) => void;
  /** Soundboard mudou (cadastro, troca, remoção): lista inteira, na ordem. */
  'sons:atualizados': (sons: SomDto[]) => void;
  /** A própria pessoa leu uma conversa (em qualquer computador): o contador zera em todos. */
  'lido:atualizado': (payload: { chave: string; ultimaMensagemId: number }) => void;
  /** Conversa direta nova (ou com mensagem nova): chega só para os dois participantes. */
  'dm:atualizada': (dm: DmDto) => void;
  /** RF-13: lista inteira de quem está na voz (até 20 pessoas), a cada mudança. */
  'voz:estados': (estados: VozEstadoDto[]) => void;
  /** A mesma pessoa entrou na voz por outro computador: este sai da sala. */
  'voz:tirado': (payload: { motivo: 'outro_computador' | 'castigo' }) => void;
  /** RF-23: alguém tocou um som do soundboard; chega só para quem está naquele canal de voz. */
  'som:tocado': (payload: { somId: number; porUsuarioId: number; canalVozId: number }) => void;
  /** audios-na-loja: alguém tocou um áudio comprado; o áudio vem inteiro (quem ouve pode não ter). */
  'audio:tocado': (payload: { audio: AudioLojaDto; porUsuarioId: number; canalVozId: number }) => void;
  /** RN-10: transmissão de tela começou ou parou (para todos: a barra mostra quem transmite). */
  'tela:iniciada': (t: TransmissaoDto) => void;
  /** Nome ou imagem do servidor mudou. */
  'servidor:atualizado': (s: { nome: string; iconeUrl: string | null; afk?: AfkDto | null }) => void;
  /** mover-e-afk: alguém moveu você para outra sala (troque de sala) ou desconectou você da chamada. */
  'voz:movido': (payload: { canalVozId: number; canalNome: string; porNome: string }) => void;
  /** celular (RN-11): alguém na voz está me chamando para a sala dele. */
  'voz:chamado': (payload: ChamadoVozDto) => void;
  /** chamar-tocando (RF-4): o chamado acabou (para quem chamou e para quem foi chamado). */
  'voz:chamado:fim': (payload: FimChamadoDto) => void;
  'voz:desconectado': (payload: { porNome: string }) => void;
  'tela:parada': (payload: { canalVozId: number; usuarioId: number }) => void;
  /** Quem assiste a transmissão do canal mudou. */
  'tela:espectadores': (payload: { canalVozId: number; usuarioId: number; espectadores: number[] }) => void;
  /** RF-37: status de alguém mudou. */
  'presenca:atualizada': (payload: { id: number; status: StatusPessoa }) => void;
  /** Atividade de alguém (jogo, música) mudou; null = nada. */
  'atividade:atualizada': (payload: { id: number; atividade: AtividadeDto | null }) => void;
  /** Conta removida por um administrador: some da lista. */
  'usuario:removido': (payload: { id: number }) => void;
  /** Backlog v2, item 10c: a lista de cargos personalizados mudou. */
  'funcoes:atualizadas': (funcoes: FuncaoDto[]) => void;
  /** Backlog v2, item 14: o bot de música mudou num canal de voz (sem tocando e fila vazia = parou). */
  'musica:estado': (estado: EstadoMusica) => void;
  /** Amizades da conta mudaram (pedido, aceite, recusa ou remoção): a lista inteira, e quem é cada pessoa. */
  'amizades:atualizadas': (payload: { amizades: AmizadeDto[]; conhecidos: UsuarioDto[] }) => void;
}

/** Eventos cliente → servidor, sempre com resposta (ack). */
export interface EventosCliente {
  /** RN-7: qualquer membro cria e renomeia. */
  'canal:criar': (dados: { tipo: TipoCanal; nome: string }, ack: Ack<CanalDto>) => void;
  'canal:renomear': (dados: { id: number; nome: string }, ack: Ack<CanalDto>) => void;
  /** RN-7, RN-8: só administrador remove; apaga o histórico do canal. */
  'canal:remover': (dados: { id: number }, ack: Ack) => void;
  /** reordenar-canais (RN-1, RN-3): leva o canal para a posição (1 = primeiro) da lista do seu tipo; só com Gerenciar canais. */
  'canal:mover': (dados: { id: number; posicao: number }, ack: Ack<CanalDto[]>) => void;
  /** RF-8: enviar mensagem num canal de texto (DMs na T12). */
  /** Anexos já enviados por POST /api/anexos (até 10). */
  /** Resposta: `respostaA` é a original (mesmo canal ou DM); `avisar` (padrão true) avisa o autor dela como numa menção. */
  'mensagem:enviar': (
    dados: { destino: Destino; texto: string; anexos?: string[]; respostaA?: number; avisar?: boolean; gif?: GifDto },
    ack: Ack<MensagemDto>,
  ) => void;
  /** RN-9: só o autor edita. */
  'mensagem:editar': (dados: { id: number; texto: string }, ack: Ack<MensagemDto>) => void;
  /** RN-9: o autor apaga; administrador apaga qualquer mensagem de canal. */
  'mensagem:apagar': (dados: { id: number }, ack: Ack) => void;
  /** Põe a reação da pessoa, ou tira se ela já tinha usado esse emoji; responde com a lista inteira. */
  'reacao:alternar': (dados: { mensagemId: number; emoji: string }, ack: Ack<ReacaoDto[]>) => void;
  /** chat-fixar-e-buscar: fixar e desafixar (canal: "Fixar mensagens"; DM: os dois participantes). */
  'mensagem:fixar': (dados: { id: number }, ack: Ack) => void;
  'mensagem:desafixar': (dados: { id: number }, ack: Ack) => void;
  /** Sinal de "digitando" (sem resposta). */
  digitando: (dados: { destino: Destino }) => void;
  /** RF-12: leu a conversa até esta mensagem (sem resposta; só avança, nunca volta). */
  'lido:marcar': (dados: { destino: Destino; ultimaMensagemId: number }) => void;
  /** RF-12a: abre (ou cria) a conversa direta com outra pessoa. */
  'dm:abrir': (dados: { usuarioId: number }, ack: Ack<DmDto>) => void;
  /** RF-13: entrou, mudou (mute/deafen/câmera) ou saiu (canalVozId null) da voz. */
  'voz:estado': (dados: VozEstadoPedido, ack: Ack) => void;
  /** mover-e-afk: mover quem está em chamada (só com "Mover membros") e desconectar da chamada. */
  'voz:mover': (dados: { usuarioId: number; canalVozId: number }, ack: Ack) => void;
  /** celular (RN-11): chama alguém do servidor para a sala de voz em que estou. */
  'voz:chamar': (dados: { usuarioId: number }, ack: Ack<{ id: string } | undefined>) => void;
  /** chamar-tocando (RN-4): quem foi chamado atende (vai para a sala) ou recusa. */
  'voz:responder': (dados: { id: string; aceitar: boolean }, ack: Ack) => void;
  /** chamar-tocando (RN-5): quem chamou desiste. */
  'voz:cancelar': (dados: { id: string }, ack: Ack) => void;
  'voz:desconectar': (dados: { usuarioId: number }, ack: Ack) => void;
  /** RF-23: toca um som para o canal de voz em que estou (RN-12, RN-13). */
  /** Um som do servidor (`somId`) ou um áudio comprado na loja (`audioId`). */
  'som:tocar': (dados: { somId: number } | { audioId: number }, ack: Ack) => void;
  /** RF-26/RN-10: pede a trava do canal para transmitir (recusa se outro já transmite). */
  'tela:pedir': (dados: { canalVozId: number; qualidade: QualidadeTela }, ack: Ack<TransmissaoDto>) => void;
  'tela:parar': (dados: { canalVozId: number }, ack: Ack) => void;
  /** Abri ou fechei a transmissão de alguém do meu canal de voz. */
  'tela:assistir': (dados: { canalVozId: number; usuarioId?: number; assistindo: boolean }, ack: Ack) => void;
  /** RN-25: o computador ficou ocioso (ou voltou), sem resposta. */
  'presenca:ausente': (dados: { ausente: boolean }) => void;
  /** Backlog v2, item 2: status escolhido (vale até trocar; o app reenvia ao reconectar). */
  'presenca:escolher': (dados: { status: EscolhaStatus }) => void;
  /** Minha atividade (jogo, música) mudou; null = nada. */
  'presenca:atividade': (dados: { atividade: AtividadeDto | null }) => void;
  /** Backlog v2, item 14: bot de música no canal de voz em que estou (/tocar, /pular, /parar). */
  'musica:comando': (dados: ComandoMusica, ack: Ack<EstadoMusica>) => void;
  /** Amigos: pedir (se a outra pessoa já pediu, vira amizade), aceitar e recusar/desfazer. */
  'amizade:pedir': (dados: { usuarioId: number }, ack: Ack<AmizadeDto[]>) => void;
  'amizade:aceitar': (dados: { usuarioId: number }, ack: Ack<AmizadeDto[]>) => void;
  'amizade:remover': (dados: { usuarioId: number }, ack: Ack<AmizadeDto[]>) => void;
}

/**
 * Batimento do Socket.IO: queda de rede sem fechamento da conexão (cabo, Wi-Fi) é percebida
 * em até PING_INTERVALO + PING_TOLERANCIA (< 10 s, CA-42).
 */
export const PING_INTERVALO_MS = 5000;
export const PING_TOLERANCIA_MS = 4000;

/** Mensagem do erro de handshake quando o token não vale. */
export const ERRO_HANDSHAKE_NAO_AUTENTICADO = 'nao_autenticado';

/** Backlog v2: total de não lidas da pessoa neste servidor, para o número no ícone da coluna de servidores. */
export interface ResumoNaoLidas {
  total: number;
}

/** Backlog v2, item 14: uma música da fila do bot. */
export interface MusicaDto {
  titulo: string;
  /** Endereço da página (YouTube). */
  url: string;
  /** Duração em segundos (0 = desconhecida, ex.: ao vivo). */
  duracao: number;
  pedidoPor: number;
}

/** O bot num canal de voz: o que toca agora e o que vem depois. */
export interface EstadoMusica {
  canalVozId: number;
  tocando: MusicaDto | null;
  /** Quando a música atual começou (ms desde a época), para mostrar o tempo. */
  desde: number | null;
  fila: MusicaDto[];
  /** Música atual pausada (/pause). */
  pausado?: boolean;
  /** O ToOuvini está na sala (mesmo sem tocar: depois de /stop ele espera alguns minutos). */
  conectado?: boolean;
  /** Buscando o áudio da música atual no YouTube (ainda sem som). */
  carregando?: boolean;
  /** Por que a última música não tocou (ex.: o YouTube pediu login); null quando está tudo bem. */
  erro?: string | null;
}

export type ComandoMusica =
  | { comando: 'tocar'; busca: string }
  | { comando: 'pausar' }
  | { comando: 'continuar' }
  | { comando: 'pular' }
  | { comando: 'parar' }
  | { comando: 'expulsar' };

/** Comandos do ToOuvini para a lista que abre ao digitar "/" no chat (o primeiro nome é o que aparece). */
export const COMANDOS_MUSICA: readonly { nomes: string[]; argumento?: string; descricao: string }[] = [
  { nomes: ['play', 'tocar', 'p'], argumento: 'link, playlist ou nome', descricao: 'Toca ou põe na fila (link de playlist põe a playlist inteira)' },
  { nomes: ['pause', 'pausar'], descricao: 'Pausa a música' },
  { nomes: ['resume', 'continuar'], descricao: 'Continua a música pausada' },
  { nomes: ['next', 'skip', 'pular'], descricao: 'Pula para a próxima da fila' },
  { nomes: ['stop', 'parar'], descricao: 'Para e limpa a fila (o ToOuvini espera um pouco na sala)' },
  { nomes: ['queue', 'fila'], descricao: 'Mostra a fila' },
  { nomes: ['kick', 'sair'], descricao: 'Tira o ToOuvini da sala' },
];

/** Até quantas músicas esperam na fila de um canal, e a duração máxima de cada uma. */
export const LIMITE_FILA_MUSICA = 50;
/** Em quantos canais (de qualquer servidor) o ToOuvini toca ao mesmo tempo. */
export const LIMITE_CANAIS_MUSICA = 5;
export const DURACAO_MAXIMA_MUSICA_S = 3 * 60 * 60;

/**
 * Lê um comando de música digitado no chat: "/tocar <link ou busca>", "/pular", "/parar".
 * Devolve undefined se o texto não é comando de música (vai como mensagem normal).
 */
export function lerComandoMusica(texto: string): ComandoMusica | { comando: 'fila' } | { erro: string } | undefined {
  const m = /^\/([a-zà-ú]+)(?:\s+([\s\S]*))?$/i.exec(texto.trim());
  if (!m) return undefined;
  const nome = m[1]!.toLowerCase();
  const resto = (m[2] ?? '').trim();
  const def = COMANDOS_MUSICA.find((c) => c.nomes.includes(nome));
  if (!def) return undefined;
  switch (def.nomes[0]) {
    case 'play':
      if (!resto) return { comando: 'continuar' };
      if (resto.length > 300) return { erro: 'Busca longa demais.' };
      return { comando: 'tocar', busca: resto };
    case 'pause':
      return { comando: 'pausar' };
    case 'resume':
      return { comando: 'continuar' };
    case 'next':
      return { comando: 'pular' };
    case 'stop':
      return { comando: 'parar' };
    case 'queue':
      return { comando: 'fila' };
    default:
      return { comando: 'expulsar' };
  }
}

/** O que fazer ao fechar a janela do app. */
export type AcaoFechar = 'perguntar' | 'bandeja' | 'sair';

/** A escolha valendo: a nova, senão a antiga (só se a pessoa tinha mexido), senão perguntar. */
export function acaoAoFechar(c: { aoFechar?: AcaoFechar; fecharParaBandeja?: boolean }): AcaoFechar {
  if (c.aoFechar === 'perguntar' || c.aoFechar === 'bandeja' || c.aoFechar === 'sair') return c.aoFechar;
  if (c.fecharParaBandeja === false) return 'sair';
  return 'perguntar';
}

/**
 * Servidores (comunidades) na mesma instalação: uma conta, vários servidores. O principal (id 1)
 * fica no endereço raiz; os outros em <endereço>/c/<id>. Cada um tem canais, cargos, sons e convite próprios.
 */
export const COMUNIDADE_PRINCIPAL = 1;
/** Quantos servidores cada pessoa pode criar. */
export const LIMITE_SERVIDORES_POR_PESSOA = 5;

export interface ComunidadeDto {
  id: number;
  nome: string;
  /** Imagem do servidor (/files/<id>), se tiver. */
  iconeUrl?: string | null;
  /** Endereço do servidor para o app (raiz para o principal, /c/<id> para os outros). */
  url: string;
}

export interface CriarComunidadeRequest {
  nome: string;
}

/** Caminho do servidor dentro da instalação ('' no principal). */
export const caminhoComunidade = (id: number) => (id === COMUNIDADE_PRINCIPAL ? '' : `/c/${id}`);

/** "https://x.io/c/3" → { base: "https://x.io", comunidade: 3 }; sem /c/<id>, o principal. */
export function separarComunidade(url: string): { base: string; comunidade: number } {
  const m = /^(.*?)\/c\/(\d{1,9})\/?$/.exec(url);
  return m ? { base: m[1]!, comunidade: Number(m[2]) } : { base: url.replace(/\/+$/, ''), comunidade: COMUNIDADE_PRINCIPAL };
}

/**
 * infra-e-atualizacao (T-6): endereços que mudaram para o endereço fixo. Fixo no código, nunca vindo de um servidor: um
 * servidor (ou quem pegar o IP antigo depois) não consegue mandar o app levar a sessão para outro host. Só https.
 */
export const ENDERECOS_MOVIDOS: Readonly<Record<string, string>> = {
  'https://168-138-133-232.sslip.io': 'https://tofalany.duckdns.org',
};

/** Identidade do ToOuvini na sala de voz (o volume dele fica guardado por esta chave, como o de uma pessoa). */
export const IDENTIDADE_BOT_MUSICA = 'bot-musica';
/** Volume inicial do ToOuvini para quem ouve (música costuma ser mais alta que voz). */
export const VOLUME_BOT_PADRAO = 0.5;

/** Amizade vista por mim: amigo, pedido que eu mandei (aguardando) ou pedido que recebi (posso aceitar). */
export interface AmizadeDto {
  usuarioId: number;
  situacao: 'amigo' | 'enviado' | 'recebido';
}
