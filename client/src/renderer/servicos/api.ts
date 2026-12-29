import type {
  AfkDto,
  PreferenciasAvisoDto,
  SessaoAparelhoDto,
  AudioLojaAdminDto,
  AudioLojaDto,
  RaridadeAudio,
  FixadaDto,
  PedidoBusca,
  RespostaBusca,
  AnexoDto,
  AtualizarPerfilRequest,
  CadastroRequest,
  Cargo,
  ConviteDto,
  ErroApi,
  PaginaMensagens,
  GifConfig,
  PerfilDto,
  UsuarioAdminDto,
  FiltroAuditoria,
  LoginRequest,
  PaginaAuditoria,
  PreviaLink,
  RedefinicaoDto,
  RedefinirSenhaRequest,
  SessaoResponse,
  SomDto,
  TokenVozResponse,
  UsuarioDto,
  FuncaoDto,
  ResumoNaoLidas,
  ComunidadeDto,
  BanimentoDto,
  CatalogoLojaDto,
  EnvioAdminDto,
  EnvioDto,
  MeusEnviosDto,
  ItemLoja,
  LojaEstadoDto,
  MovimentoDto,
  DoisFatoresDto,
  InicioDoisFatoresDto,
  CompraPocaoDto,
  TipoPocao,
} from '@tofalando/shared';

type Buscar = (url: string, init?: RequestInit) => Promise<Response>;

/** Erros 5xx cuja mensagem é para a pessoa ler (não é detalhe interno). */
const ERROS_5XX_COM_MENSAGEM = new Set<string>(['voz_indisponivel', 'atualizacao_indisponivel']);

/** Erro de chamada à API, com a mensagem do servidor (4xx) ou uma genérica (rede / 5xx). */
export class ErroApiCliente extends Error {
  constructor(
    readonly status: number,
    readonly codigo: string,
    mensagem: string,
  ) {
    super(mensagem);
  }

  get semConexao(): boolean {
    return this.status === 0;
  }
}

export interface ClienteApi {
  cadastrar(dados: CadastroRequest): Promise<SessaoResponse>;
  entrar(dados: LoginRequest): Promise<SessaoResponse>;
  sair(): Promise<void>;
  eu(): Promise<UsuarioDto>;
  /** Backlog v2: total de não lidas neste servidor (número no ícone da coluna de servidores). */
  naoLidas(): Promise<ResumoNaoLidas>;
  /** Vários servidores na mesma instalação: os meus, criar (administrador do principal), entrar com convite, sair e excluir. */
  comunidades(): Promise<ComunidadeDto[]>;
  criarComunidade(nome: string): Promise<ComunidadeDto>;
  entrarComunidade(codigo: string): Promise<ComunidadeDto>;
  sairComunidade(): Promise<void>;
  excluirComunidade(): Promise<void>;
  /** Administrador: nome e imagem do servidor do endereço. */
  renomearComunidade(nome: string): Promise<ComunidadeDto>;
  /** mover-e-afk (RF-4): sala de AFK (null = desligada) e o tempo, só o administrador. */
  definirAfk(canalId: number | null, minutos: number): Promise<{ afk: AfkDto | null }>;
  /** Moderação (administrador ou cargo com "Moderar membros"). */
  castigar(id: number, minutos: number, motivo: string | null): Promise<UsuarioDto>;
  tirarCastigo(id: number): Promise<UsuarioDto>;
  expulsar(id: number, motivo: string | null): Promise<void>;
  banir(id: number, motivo: string | null): Promise<void>;
  banidos(): Promise<BanimentoDto[]>;
  desbanir(id: number): Promise<void>;
  enviarIconeComunidade(arquivo: Blob, nome: string): Promise<ComunidadeDto>;
  removerIconeComunidade(): Promise<ComunidadeDto>;
  /** ToOuvini: cookies do YouTube (administrador do principal). */
  situacaoMusica(): Promise<{ cookies: boolean; atualizadoEm: number | null }>;
  /** infra-e-atualizacao: pede à VM para conferir a versão nova na hora (administrador da instalação). */
  atualizarServidor(): Promise<{ ok: true }>;
  enviarCookiesMusica(conteudo: string): Promise<{ cookies: boolean; atualizadoEm: number | null }>;
  removerCookiesMusica(): Promise<void>;
  auditoria(filtro: FiltroAuditoria): Promise<PaginaAuditoria>;
  atualizarPerfil(dados: AtualizarPerfilRequest): Promise<UsuarioDto>;
  enviarAvatar(arquivo: Blob, nome: string): Promise<{ avatarUrl: string }>;
  /** Mini perfil: envia a imagem ou o GIF de fundo; devolve o perfil novo. */
  enviarFundo(arquivo: Blob, nome: string): Promise<UsuarioDto>;
  /** Mini perfil: tira o fundo (imagem e cores). */
  removerFundo(): Promise<UsuarioDto>;
  usuariosAdmin(): Promise<UsuarioAdminDto[]>;
  mudarCargo(id: number, cargo: Cargo): Promise<UsuarioDto>;
  removerConta(id: number): Promise<void>;
  /** Backlog v2, item 10c: cargos personalizados (só administrador). */
  criarFuncao(f: Omit<FuncaoDto, 'id'>): Promise<FuncaoDto>;
  editarFuncao(id: number, f: Omit<FuncaoDto, 'id'>): Promise<FuncaoDto>;
  removerFuncao(id: number): Promise<void>;
  definirFuncao(usuarioId: number, funcaoId: number | null): Promise<UsuarioDto>;
  /** Backlog v2, item 10b: prévia de um link (undefined quando não há). */
  previa(url: string): Promise<PreviaLink | undefined>;
  /** Mini perfil: amigos e servidores em comum (404 = não dá para ver). */
  perfilDe(id: number): Promise<PerfilDto>;
  /** qualidade-de-vida, RF-2: servidores para onde dá para convidar a pessoa. */
  convidaveis(id: number): Promise<ComunidadeDto[]>;
  convidar(id: number, comunidadeId: number): Promise<{ ok: true }>;
  /** Busca de GIF: chave e código da pessoa na Klipy; undefined com a busca desligada (204). */
  configGif(): Promise<GifConfig | undefined>;
  /** Backlog v2, item 3: código de redefinição de senha (só administrador). */
  gerarRedefinicao(id: number): Promise<RedefinicaoDto>;
  /** Backlog v2, item 3: "Esqueci a senha" com o código recebido. */
  redefinirSenha(dados: RedefinirSenhaRequest): Promise<void>;
  lerConvite(): Promise<ConviteDto>;
  trocarConvite(codigo: string): Promise<ConviteDto>;
  /** `ate`: carrega de uma vez da mensagem `ate` até `antes` (ir até a original de uma resposta). */
  /** `janela.em`: em volta de uma mensagem; `janela.depois`: para baixo (chat-fixar-e-buscar). */
  mensagensCanal(canalId: number, antes?: number, ate?: number, janela?: JanelaHistorico): Promise<PaginaMensagens>;
  mensagensDm(dmId: number, antes?: number, ate?: number, janela?: JanelaHistorico): Promise<PaginaMensagens>;
  /** chat-fixar-e-buscar: fixadas da conversa e a busca. */
  fixadasCanal(canalId: number): Promise<{ fixadas: FixadaDto[] }>;
  fixadasDm(dmId: number): Promise<{ fixadas: FixadaDto[] }>;
  buscar(pedido: PedidoBusca): Promise<RespostaBusca>;
  enviarAnexo(arquivo: Blob, nome: string): Promise<AnexoDto>;
  sons(): Promise<SomDto[]>;
  cadastrarSom(nome: string, arquivo: Blob, nomeArquivo: string): Promise<SomDto>;
  trocarSom(id: number, mudanca: { nome?: string; arquivo?: { dados: Blob; nome: string } }): Promise<SomDto>;
  removerSom(id: number): Promise<void>;
  /** RF-13: token do LiveKit para o canal de voz. */
  tokenVoz(canalVozId: number): Promise<TokenVozResponse>;
  /** Pontos e loja: catálogo com preços e o meu estado; comprar; extrato (do mais novo para o mais antigo). */
  loja(): Promise<CatalogoLojaDto>;
  comprarNaLoja(item: ItemLoja): Promise<LojaEstadoDto>;
  extratoLoja(antes?: number): Promise<{ movimentos: MovimentoDto[] }>;
  /** pocoes-e-bonus: compra de poção (o resultado do caos e da roubada vem junto). */
  comprarPocao?(tipo: TipoPocao): Promise<CompraPocaoDto>;
  /** celular (RN-12): aparelhos conectados da conta. */
  sessoes?(): Promise<SessaoAparelhoDto[]>;
  desconectarSessao?(id: string): Promise<void>;
  /** celular (RN-1 v2): o que avisa por push (fica no servidor). */
  gravarPreferenciasAviso?(p: PreferenciasAvisoDto): Promise<PreferenciasAvisoDto>;
  /** relatar-bugs-e-melhorias: meus envios, recompensas e limites; enviar bug ou melhoria; sugerir áudio; fechar o aviso. */
  meusEnvios?(): Promise<MeusEnviosDto>;
  enviarRelato?(relato: { tipo: 'bug' | 'melhoria'; texto: string; versaoApp?: string; sistema?: string }): Promise<EnvioDto>;
  sugerirAudio?(nome: string, arquivo: Blob, nomeArquivo: string): Promise<EnvioDto>;
  marcarEnvioVisto?(id: number): Promise<void>;
  /** relatar-bugs-e-melhorias (administrador da instalação, pelo principal): pendentes e decididos; decidir. */
  enviosAdmin?(antes?: number): Promise<EnvioAdminDto[]>;
  decidirEnvio?(id: number, decisao: { decisao: 'aprovar' | 'negar'; mensagem?: string; raridade?: RaridadeAudio }): Promise<EnvioAdminDto>;
  /** audios-na-loja (administrador da instalação, pelo principal): áudios da loja. */
  audiosLojaAdmin?(): Promise<AudioLojaAdminDto[]>;
  cadastrarAudioLoja?(nome: string, raridade: RaridadeAudio, arquivo: Blob, nomeArquivo: string): Promise<AudioLojaDto>;
  alterarAudioLoja?(id: number, mudanca: { nome?: string; raridade?: RaridadeAudio }): Promise<AudioLojaDto>;
  retirarAudioLoja?(id: number): Promise<void>;
  /** Autenticação em dois fatores da minha conta; o administrador desliga a de alguém. */
  doisFatores(): Promise<DoisFatoresDto>;
  iniciarDoisFatores(senha: string): Promise<InicioDoisFatoresDto>;
  ativarDoisFatores(codigo: string): Promise<{ codigos: string[] }>;
  desativarDoisFatores(senha: string, codigo: string): Promise<DoisFatoresDto>;
  desligarDoisFatoresDe(usuarioId: number): Promise<void>;
}

/** Histórico em janela (chat-fixar-e-buscar): em volta de uma mensagem ou para baixo. */
export interface JanelaHistorico {
  em?: number;
  depois?: number;
}

function consulta(filtro: object): string {
  const p = new URLSearchParams();
  for (const [chave, valor] of Object.entries(filtro)) if (valor !== undefined && valor !== '') p.set(chave, String(valor));
  const texto = p.toString();
  return texto ? `?${texto}` : '';
}

/** celular (RN-12): nome do aparelho em "Aparelhos conectados" (sem nada que identifique a pessoa). */
export function nomeDoAparelho(agente: string = typeof navigator === 'undefined' ? '' : navigator.userAgent): string {
  if (/Android/i.test(agente)) return 'Celular Android';
  if (/Windows/i.test(agente)) return 'Computador (Windows)';
  if (/Linux/i.test(agente)) return 'Computador (Linux)';
  return 'Computador';
}

export function criarApi(servidorUrl: string, token: string | null = null, buscar: Buscar = fetch): ClienteApi {
  async function chamar<T>(metodo: string, caminho: string, corpo?: unknown): Promise<T> {
    const cabecalhos: Record<string, string> = {};
    const formulario = corpo instanceof FormData;
    if (corpo !== undefined && !formulario) cabecalhos['content-type'] = 'application/json';
    if (token) cabecalhos.authorization = `Bearer ${token}`;
    let resposta: Response;
    try {
      resposta = await buscar(`${servidorUrl}${caminho}`, {
        method: metodo,
        headers: cabecalhos,
        body: corpo === undefined ? undefined : formulario ? corpo : JSON.stringify(corpo),
        signal: AbortSignal.timeout(formulario ? 120_000 : 15_000),
      });
    } catch {
      throw new ErroApiCliente(0, 'sem_conexao', 'Sem conexão com o servidor.');
    }
    if (resposta.status === 204) return undefined as T;
    let dados: unknown;
    try {
      dados = await resposta.json();
    } catch {
      dados = undefined;
    }
    if (!resposta.ok) {
      const erro = dados as Partial<ErroApi> | undefined;
      // 5xx esconde o detalhe interno, exceto os avisos que o servidor dá de propósito (ex.: voz sem LiveKit configurado).
      if ((resposta.status < 500 || (erro?.erro !== undefined && ERROS_5XX_COM_MENSAGEM.has(erro.erro))) && erro?.mensagem)
        throw new ErroApiCliente(resposta.status, erro.erro ?? 'erro', erro.mensagem);
      // 502/503/504 sem mensagem própria: é o proxy na frente de um servidor reiniciando (atualização automática).
      if (resposta.status >= 502 && resposta.status <= 504)
        throw new ErroApiCliente(
          resposta.status,
          erro?.erro ?? 'erro',
          'O servidor está reiniciando (provavelmente atualizando). Tente de novo em alguns segundos.',
        );
      throw new ErroApiCliente(resposta.status, erro?.erro ?? 'erro', 'O servidor teve um problema. Tente de novo em instantes.');
    }
    return dados as T;
  }

  return {
    cadastrar: (dados) => chamar('POST', '/api/auth/cadastro', { ...dados, aparelho: dados.aparelho ?? nomeDoAparelho() }),
    entrar: (dados) => chamar('POST', '/api/auth/login', { ...dados, aparelho: dados.aparelho ?? nomeDoAparelho() }),
    sair: () => chamar('POST', '/api/auth/sair'),
    eu: () => chamar('GET', '/api/eu'),
    naoLidas: () => chamar('GET', '/api/nao-lidas'),
    comunidades: () => chamar('GET', '/api/comunidades'),
    criarComunidade: (nome) => chamar('POST', '/api/comunidades', { nome }),
    entrarComunidade: (codigo) => chamar('POST', '/api/comunidades/entrar', { codigo }),
    sairComunidade: () => chamar('POST', '/api/comunidade/sair'),
    excluirComunidade: () => chamar('DELETE', '/api/comunidade'),
    renomearComunidade: (nome) => chamar('PATCH', '/api/comunidade', { nome }),
    definirAfk: (canalId, minutos) => chamar('PATCH', '/api/comunidade/afk', { canalId, minutos }),
    castigar: (id, minutos, motivo) => chamar('POST', `/api/moderacao/${id}/castigo`, { minutos, motivo }),
    tirarCastigo: (id) => chamar('DELETE', `/api/moderacao/${id}/castigo`),
    expulsar: (id, motivo) => chamar('POST', `/api/moderacao/${id}/expulsar`, { motivo }),
    banir: (id, motivo) => chamar('POST', `/api/moderacao/${id}/banir`, { motivo }),
    banidos: () => chamar('GET', '/api/moderacao/banidos'),
    desbanir: (id) => chamar('DELETE', `/api/moderacao/banidos/${id}`),
    enviarIconeComunidade: (arquivo, nome) => {
      const form = new FormData();
      form.append('arquivo', arquivo, nome);
      return chamar('PUT', '/api/comunidade/icone', form);
    },
    removerIconeComunidade: () => chamar('DELETE', '/api/comunidade/icone'),
    situacaoMusica: () => chamar('GET', '/api/admin/musica'),
    atualizarServidor: () => chamar('POST', '/api/admin/servidor/atualizar'),
    enviarCookiesMusica: (conteudo) => chamar('PUT', '/api/admin/musica/cookies', { conteudo }),
    removerCookiesMusica: () => chamar('DELETE', '/api/admin/musica/cookies'),
    auditoria: (filtro) => chamar('GET', `/api/admin/auditoria${consulta(filtro)}`),
    atualizarPerfil: (dados) => chamar('PATCH', '/api/eu', dados),
    usuariosAdmin: () => chamar('GET', '/api/admin/usuarios'),
    mudarCargo: (id, cargo) => chamar('PATCH', `/api/admin/usuarios/${id}/cargo`, { cargo }),
    removerConta: (id) => chamar('DELETE', `/api/admin/usuarios/${id}`),
    gerarRedefinicao: (id) => chamar('POST', `/api/admin/usuarios/${id}/redefinicao`),
    previa: (url) => chamar('GET', `/api/previa?url=${encodeURIComponent(url)}`),
    configGif: () => chamar('GET', '/api/gif/config'),
    perfilDe: (id) => chamar('GET', `/api/usuarios/${id}/perfil`),
    convidaveis: (id) => chamar('GET', `/api/usuarios/${id}/convites`),
    convidar: (id, comunidadeId) => chamar('POST', `/api/usuarios/${id}/convites`, { comunidadeId }),
    criarFuncao: (f) => chamar('POST', '/api/admin/funcoes', f),
    editarFuncao: (id, f) => chamar('PUT', `/api/admin/funcoes/${id}`, f),
    removerFuncao: (id) => chamar('DELETE', `/api/admin/funcoes/${id}`),
    definirFuncao: (usuarioId, funcaoId) => chamar('PATCH', `/api/admin/usuarios/${usuarioId}/funcao`, { funcaoId }),
    redefinirSenha: (dados) => chamar('POST', '/api/auth/redefinir', dados),
    lerConvite: () => chamar('GET', '/api/admin/convite'),
    trocarConvite: (codigo) => chamar('PUT', '/api/admin/convite', { codigo }),
    enviarAnexo: (arquivo, nome) => {
      const form = new FormData();
      form.append('arquivo', arquivo, nome);
      return chamar('POST', '/api/anexos', form);
    },
    sons: () => chamar('GET', '/api/sons'),
    cadastrarSom: (nome, arquivo, nomeArquivo) => {
      const form = new FormData();
      form.append('nome', nome);
      form.append('arquivo', arquivo, nomeArquivo);
      return chamar('POST', '/api/admin/sons', form);
    },
    trocarSom: (id, mudanca) => {
      const form = new FormData();
      if (mudanca.nome !== undefined) form.append('nome', mudanca.nome);
      if (mudanca.arquivo) form.append('arquivo', mudanca.arquivo.dados, mudanca.arquivo.nome);
      return chamar('PUT', `/api/admin/sons/${id}`, form);
    },
    removerSom: (id) => chamar('DELETE', `/api/admin/sons/${id}`),
    tokenVoz: (canalVozId) => chamar('POST', '/api/livekit/token', { canalVozId }),
    loja: () => chamar('GET', '/api/loja'),
    comprarNaLoja: (item) => chamar('POST', '/api/loja/comprar', item),
    extratoLoja: (antes) => chamar('GET', `/api/loja/extrato${consulta({ antes })}`),
    comprarPocao: (tipo) => chamar('POST', '/api/loja/pocao', { tipo }),
    sessoes: () => chamar('GET', '/api/sessoes'),
    desconectarSessao: (id) => chamar('DELETE', `/api/sessoes/${encodeURIComponent(id)}`),
    gravarPreferenciasAviso: (p) => chamar('PUT', '/api/conta/preferencias-aviso', p),
    meusEnvios: () => chamar('GET', '/api/envios'),
    enviarRelato: (relato) => chamar('POST', '/api/envios', relato),
    sugerirAudio: (nome, arquivo, nomeArquivo) => {
      const form = new FormData();
      form.append('nome', nome);
      form.append('arquivo', arquivo, nomeArquivo);
      return chamar('POST', '/api/envios/audio', form);
    },
    enviosAdmin: (antes) => chamar('GET', `/api/admin/envios${consulta({ antes })}`),
    decidirEnvio: (id, decisao) => chamar('POST', `/api/admin/envios/${id}/decidir`, decisao),
    marcarEnvioVisto: (id) => chamar('POST', `/api/envios/${id}/visto`),
    audiosLojaAdmin: () => chamar('GET', '/api/admin/loja/audios'),
    cadastrarAudioLoja: (nome, raridade, arquivo, nomeArquivo) => {
      const form = new FormData();
      form.append('nome', nome);
      form.append('raridade', raridade);
      form.append('arquivo', arquivo, nomeArquivo);
      return chamar('POST', '/api/admin/loja/audios', form);
    },
    alterarAudioLoja: (id, mudanca) => chamar('PATCH', `/api/admin/loja/audios/${id}`, mudanca),
    retirarAudioLoja: (id) => chamar('DELETE', `/api/admin/loja/audios/${id}`),
    doisFatores: () => chamar('GET', '/api/conta/2fa'),
    iniciarDoisFatores: (senha) => chamar('POST', '/api/conta/2fa/iniciar', { senha }),
    ativarDoisFatores: (codigo) => chamar('POST', '/api/conta/2fa/ativar', { codigo }),
    desativarDoisFatores: (senha, codigo) => chamar('POST', '/api/conta/2fa/desativar', { senha, codigo }),
    desligarDoisFatoresDe: async (usuarioId) => {
      await chamar('POST', `/api/admin/usuarios/${usuarioId}/2fa/desligar`);
    },
    mensagensDm: (dmId, antes, ate, janela) => chamar('GET', `/api/dms/${dmId}/mensagens${consulta({ antes, ate, ...janela })}`),
    fixadasCanal: (canalId) => chamar('GET', `/api/canais/${canalId}/fixadas`),
    fixadasDm: (dmId) => chamar('GET', `/api/dms/${dmId}/fixadas`),
    buscar: (pedido) => chamar('POST', '/api/busca', pedido),
    mensagensCanal: (canalId, antes, ate, janela) => chamar('GET', `/api/canais/${canalId}/mensagens${consulta({ antes, ate, ...janela })}`),
    enviarAvatar: (arquivo, nome) => {
      const form = new FormData();
      form.append('arquivo', arquivo, nome);
      return chamar('PUT', '/api/eu/avatar', form);
    },
    enviarFundo: (arquivo, nome) => {
      const form = new FormData();
      form.append('arquivo', arquivo, nome);
      return chamar('PUT', '/api/eu/fundo', form);
    },
    removerFundo: () => chamar('DELETE', '/api/eu/fundo'),
  };
}
