import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { CHAMADO_DURACAO_MS, HOSTS_MIDIA_GIF, CARENCIA_OFFLINE_MS_PADRAO, LIMITE_CONTAS_PADRAO, PRAZO_AUDITORIA_DIAS_PADRAO, normalizarUsuario, validarUsuario, type PrecosLoja } from '@tofalando/shared';

export interface Config {
  porta: number;
  host: string;
  nomeServidor: string;
  limiteContas: number;
  versao: string;
  log: boolean;
  /** Só nos testes: para onde vai o log (padrão: saída padrão). */
  logDestino?: { write(linha: string): void };
  /** Arquivo do SQLite (":memory:" nos testes). */
  caminhoBanco: string;
  /** Código de convite inicial (RN-1); depois da primeira subida vale o do banco. */
  codigoConvite: string | undefined;
  /** Tentativas de cadastro/login por IP por minuto. */
  tentativasPorMinuto: number;
  /** Atrás do Caddy (VPS): usa o IP real do cabeçalho X-Forwarded-For. */
  atrasDeProxy: boolean;
  /** De quanto em quanto tempo as conexões em tempo real reconferem a sessão no banco. */
  intervaloSessaoMs: number;
  /** RN-23: dias que a auditoria guarda. */
  prazoAuditoriaDias: number;
  /** RN-24: carência antes de registrar "offline". */
  carenciaOfflineMs: number;
  /** mover-e-afk (A5): prazo para o app movido sair da sala antiga antes de ser tirado à força. */
  prazoMoverMs: number;
  /** chamar-tocando (RN-3): quanto tempo o chamado toca (testes encurtam). */
  chamadoDuracaoMs: number;
  /**
   * Pasta dos arquivos enviados (avatares, anexos, sons). Sem ARQUIVOS: "arquivos" ao lado do banco;
   * com banco em memória (testes), uma pasta temporária.
   */
  pastaArquivos: string | undefined;
  /** Endereço público do servidor para montar o link de convite (sem ele, usa o endereço da requisição). */
  urlPublica: string | undefined;
  /**
   * infra-e-atualizacao: nomes por onde o servidor é acessado (DOMINIOS, separados por vírgula), o mesmo do Caddy. A
   * voz volta no nome por onde a pessoa chegou, se ele estiver aqui (T-5).
   */
  dominios: string[];
  /** Pasta montada da VM onde o pedido "Atualizar o servidor agora" vira um arquivo vazio (PEDIDOS; sem ela, 503). */
  pastaPedidos: string | undefined;
  /** Proxies em que o servidor confia para o X-Forwarded-For (TRUST_PROXY; padrão: redes locais), T-12. */
  proxiesConfiaveis: string | undefined;
  /** Pasta com os instaladores oferecidos na página do convite (DOWNLOADS; padrão: "downloads" ao lado do banco). */
  pastaDownloads: string | undefined;
  /**
   * LiveKit (voz, vídeo e tela). `url` é o endereço que o app usa (ws:// ou wss://); sem url, chave e
   * segredo, a voz fica indisponível (503 voz_indisponivel) e o resto do servidor funciona.
   */
  livekit: { url: string; urlInterna: string; chave: string; segredo: string } | undefined;
  /**
   * Backlog v2, item 14: bot de música (precisa do LiveKit, do yt-dlp e do ffmpeg). MUSICA=false desliga;
   * MUSICA_YTDLP_ARGS são argumentos a mais do yt-dlp (na imagem: o runtime de JavaScript).
   */
  musica: { ligada: boolean; ytdlp: string; ffmpeg: string; extras: string[]; cookies: string | undefined };
  /**
   * Pontos e loja (RN-6): ganho por minuto em voz e preços, mudados na configuração sem nova versão do app.
   * `minutoMs` e `tiqueMs` existem para os testes (minuto curto); em produção, 60 s e 15 s.
   */
  pontos: {
    porMinuto: number;
    precos: PrecosLoja & { audios: NonNullable<PrecosLoja['audios']>; pocoes: NonNullable<PrecosLoja['pocoes']> };
    minutoMs: number;
    tiqueMs: number;
    /** pocoes-e-bonus (RN-2, RN-5, RN-6): bônus em % sobre o ganho base; a sequência conta com `minutosDia` válidos. */
    bonus: { transmissaoPct: number; juntosPct: number; sequenciaPctDia: number; sequenciaMaxPct: number; minutosDia: number };
    /** pocoes-e-bonus (RN-9 a RN-17): multiplicadores em milésimos (3000 = ×3), duração em minutos válidos, faixas e limites por dia. */
    pocoes: {
      impulsoMilesimos: number;
      grupoMilesimos: number;
      minutos: number;
      caosFaixa: number;
      /** larapio-premio-raro (RN-1, RN-3): faixa comum do roubo e o prêmio raro, com a chance em vezes por mil. */
      roubadaMin: number;
      roubadaMax: number;
      roubadaPremio: number;
      roubadaPremioPorMil: number;
      limiteDiaCaos: number;
      limiteDiaRoubada: number;
    };
  };
  /** Nomes de usuário (normalizados) de quem decide os envios (DONOS). Vazio: o administrador mais antigo do principal. */
  donos: string[];
  /** relatar-bugs-e-melhorias (RN-9): recompensas em pontos e limites por conta. */
  envios: { recompensaBug: number; recompensaMelhoria: number; limiteDiaMelhorias: number; limiteBugsEmAnalise: number; limiteAudiosPendentes: number };
  /**
   * Busca de GIF (Klipy). Sem KLIPY_API_KEY, desligada. KLIPY_URL só existe para os testes (Klipy falsa):
   * com ela, o host dela também vale para a mídia e http é aceito.
   */
  gif: { chave: string; base: string; hostsMidia: RegExp; aceitarHttp: boolean } | undefined;
  /** celular: push sem conteúdo pelo FCM. Sem PUSH_FCM_CREDENCIAL (caminho do JSON da conta de serviço), desligado. */
  push: { credencial: string | undefined };
}

type Ambiente = Record<string, string | undefined>;

function inteiro(nome: string, valor: string | undefined, padrao: number, minimo: number, maximo = Number.MAX_SAFE_INTEGER): number {
  if (valor === undefined || valor === '') return padrao;
  const n = Number(valor);
  if (!Number.isInteger(n) || n < minimo || n > maximo) {
    throw new Error(`${nome} deve ser um inteiro entre ${minimo} e ${maximo} (recebido: ${valor}).`);
  }
  return n;
}

function lerVersao(): string {
  const pacote = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string };
  return pacote.version;
}

/** Lê a configuração das variáveis de ambiente (arquivo de ambiente do docker-compose). */
export function lerConfig(ambiente: Ambiente = process.env): Config {
  return {
    porta: inteiro('PORTA', ambiente.PORTA, 3000, 1, 65535),
    host: ambiente.HOST || '0.0.0.0',
    nomeServidor: ambiente.NOME_SERVIDOR || 'ToFalany',
    limiteContas: inteiro('LIMITE_CONTAS', ambiente.LIMITE_CONTAS, LIMITE_CONTAS_PADRAO, 1),
    versao: lerVersao(),
    log: ambiente.LOG !== 'false',
    caminhoBanco: ambiente.BANCO || 'data/tofalando.db',
    codigoConvite: ambiente.CODIGO_CONVITE?.trim() || undefined,
    tentativasPorMinuto: inteiro('TENTATIVAS_POR_MINUTO', ambiente.TENTATIVAS_POR_MINUTO, 10, 1),
    atrasDeProxy: ambiente.ATRAS_DE_PROXY === 'true',
    intervaloSessaoMs: inteiro('INTERVALO_SESSAO_MS', ambiente.INTERVALO_SESSAO_MS, 30_000, 50),
    prazoAuditoriaDias: inteiro('AUDITORIA_DIAS', ambiente.AUDITORIA_DIAS, PRAZO_AUDITORIA_DIAS_PADRAO, 1),
    pastaArquivos: ambiente.ARQUIVOS || undefined,
    urlPublica: ambiente.URL_PUBLICA?.trim().replace(/\/+$/, '') || undefined,
    dominios: (ambiente.DOMINIOS ?? '')
      .split(/[\s,]+/)
      .map((d) => d.trim().toLowerCase())
      .filter(Boolean),
    pastaPedidos: ambiente.PEDIDOS?.trim() || undefined,
    // Mesmo formato de DOMINIOS (vírgula ou espaço); o Fastify recebe separado por vírgula. Só vale com ATRAS_DE_PROXY.
    proxiesConfiaveis:
      (ambiente.TRUST_PROXY ?? '')
        .split(/[\s,]+/)
        .filter(Boolean)
        .join(',') || undefined,
    pastaDownloads: ambiente.DOWNLOADS || undefined,
    carenciaOfflineMs: inteiro('CARENCIA_OFFLINE_MS', ambiente.CARENCIA_OFFLINE_MS, CARENCIA_OFFLINE_MS_PADRAO, 0),
    prazoMoverMs: inteiro('PRAZO_MOVER_MS', ambiente.PRAZO_MOVER_MS, 10_000, 0),
    chamadoDuracaoMs: inteiro('CHAMADO_DURACAO_MS', ambiente.CHAMADO_DURACAO_MS, CHAMADO_DURACAO_MS, 100),
    livekit: lerLivekit(ambiente),
    gif: lerGif(ambiente),
    push: { credencial: ambiente.PUSH_FCM_CREDENCIAL || undefined },
    musica: {
      ligada: ambiente.MUSICA !== 'false',
      ytdlp: ambiente.MUSICA_YTDLP || 'yt-dlp',
      ffmpeg: ambiente.MUSICA_FFMPEG || 'ffmpeg',
      extras: extrasYtDlp(ambiente),
      // Cookies de uma conta do YouTube (o YouTube recusa IP de datacenter sem login). O administrador envia pelo app.
      cookies: ambiente.MUSICA_COOKIES || ((ambiente.BANCO || 'data/tofalando.db') === ':memory:' ? undefined : join(dirname(ambiente.BANCO || 'data/tofalando.db'), 'musica-cookies.txt')),
    },
    pontos: {
      porMinuto: inteiro('PONTOS_POR_MINUTO', ambiente.PONTOS_POR_MINUTO, 1, 1, 1000),
      precos: {
        tema: inteiro('PRECO_TEMA', ambiente.PRECO_TEMA, 600, 1, 100_000),
        vales: {
          '720p60': inteiro('PRECO_VALE_720P60', ambiente.PRECO_VALE_720P60, 200, 1, 100_000),
          '1080p30': inteiro('PRECO_VALE_1080P30', ambiente.PRECO_VALE_1080P30, 300, 1, 100_000),
          '1080p60': inteiro('PRECO_VALE_1080P60', ambiente.PRECO_VALE_1080P60, 600, 1, 100_000),
        },
        // audios-na-loja (RN-3): preço por raridade.
        audios: {
          comum: inteiro('PRECO_AUDIO_COMUM', ambiente.PRECO_AUDIO_COMUM, 100, 1, 100_000),
          raro: inteiro('PRECO_AUDIO_RARO', ambiente.PRECO_AUDIO_RARO, 300, 1, 100_000),
          epico: inteiro('PRECO_AUDIO_EPICO', ambiente.PRECO_AUDIO_EPICO, 800, 1, 100_000),
          lendario: inteiro('PRECO_AUDIO_LENDARIO', ambiente.PRECO_AUDIO_LENDARIO, 2000, 1, 100_000),
        },
        // pocoes-e-bonus (RN-19).
        pocoes: {
          impulso: inteiro('PRECO_POCAO_IMPULSO', ambiente.PRECO_POCAO_IMPULSO, 600, 1, 100_000),
          grupo: inteiro('PRECO_POCAO_GRUPO', ambiente.PRECO_POCAO_GRUPO, 600, 1, 100_000),
          caos: inteiro('PRECO_POCAO_CAOS', ambiente.PRECO_POCAO_CAOS, 800, 1, 100_000),
          escudo: inteiro('PRECO_POCAO_ESCUDO', ambiente.PRECO_POCAO_ESCUDO, 500, 1, 100_000),
          roubada: inteiro('PRECO_POCAO_ROUBADA', ambiente.PRECO_POCAO_ROUBADA, 400, 1, 100_000),
        },
      },
      bonus: {
        transmissaoPct: inteiro('BONUS_TRANSMISSAO_PCT', ambiente.BONUS_TRANSMISSAO_PCT, 50, 0, 1000),
        juntosPct: inteiro('BONUS_JUNTOS_PCT', ambiente.BONUS_JUNTOS_PCT, 50, 0, 1000),
        sequenciaPctDia: inteiro('BONUS_SEQUENCIA_PCT_DIA', ambiente.BONUS_SEQUENCIA_PCT_DIA, 10, 0, 1000),
        sequenciaMaxPct: inteiro('BONUS_SEQUENCIA_MAX_PCT', ambiente.BONUS_SEQUENCIA_MAX_PCT, 50, 0, 1000),
        minutosDia: inteiro('SEQUENCIA_MINUTOS_DIA', ambiente.SEQUENCIA_MINUTOS_DIA, 10, 1, 1440),
      },
      pocoes: {
        impulsoMilesimos: inteiro('POCAO_IMPULSO_MILESIMOS', ambiente.POCAO_IMPULSO_MILESIMOS, 3000, 1000, 100_000),
        grupoMilesimos: inteiro('POCAO_GRUPO_MILESIMOS', ambiente.POCAO_GRUPO_MILESIMOS, 1500, 1000, 100_000),
        minutos: inteiro('POCAO_MINUTOS', ambiente.POCAO_MINUTOS, 120, 1, 10_000),
        caosFaixa: inteiro('POCAO_CAOS_FAIXA', ambiente.POCAO_CAOS_FAIXA, 2000, 1, 1_000_000),
        ...lerRoubo(ambiente),
        limiteDiaCaos: inteiro('LIMITE_DIA_CAOS', ambiente.LIMITE_DIA_CAOS, 1, 1, 100),
        limiteDiaRoubada: inteiro('LIMITE_DIA_ROUBADA', ambiente.LIMITE_DIA_ROUBADA, 1, 1, 100),
      },
      minutoMs: inteiro('PONTOS_MINUTO_MS', ambiente.PONTOS_MINUTO_MS, 60_000, 50),
      tiqueMs: inteiro('PONTOS_TIQUE_MS', ambiente.PONTOS_TIQUE_MS, 15_000, 20),
    },
    donos: lerDonos(ambiente),
    envios: {
      recompensaBug: inteiro('RECOMPENSA_BUG', ambiente.RECOMPENSA_BUG, 800, 0, 100_000),
      recompensaMelhoria: inteiro('RECOMPENSA_MELHORIA', ambiente.RECOMPENSA_MELHORIA, 50, 0, 100_000),
      limiteDiaMelhorias: inteiro('LIMITE_DIA_MELHORIAS', ambiente.LIMITE_DIA_MELHORIAS, 3, 1, 100),
      limiteBugsEmAnalise: inteiro('LIMITE_BUGS_EM_ANALISE', ambiente.LIMITE_BUGS_EM_ANALISE, 5, 1, 100),
      limiteAudiosPendentes: inteiro('LIMITE_AUDIOS_PENDENTES', ambiente.LIMITE_AUDIOS_PENDENTES, 2, 1, 100),
    },
  };
}

/** DONOS: nomes de usuário separados por vírgula ou espaço, sem diferenciar maiúsculas. */
function lerDonos(ambiente: Ambiente): string[] {
  const nomes = (ambiente.DONOS ?? '').split(/[\s,]+/).filter(Boolean);
  for (const n of nomes) {
    const r = validarUsuario(n);
    if (!r.ok) throw new Error(`DONOS tem um nome de usuário inválido (${n}): ${r.erro}`);
  }
  return [...new Set(nomes.map(normalizarUsuario))];
}

/** larapio-premio-raro (RN-1, RN-3, RN-4): faixa comum (padrão 200 a 1.000) e prêmio raro (6.000, 1 por mil). */
function lerRoubo(ambiente: Ambiente): Pick<Config['pontos']['pocoes'], 'roubadaMin' | 'roubadaMax' | 'roubadaPremio' | 'roubadaPremioPorMil'> {
  const roubadaMin = inteiro('POCAO_ROUBADA_MIN', ambiente.POCAO_ROUBADA_MIN, 200, 0, 1_000_000);
  const roubadaMax = inteiro('POCAO_ROUBADA_MAX', ambiente.POCAO_ROUBADA_MAX, 1000, 1, 1_000_000);
  if (roubadaMin > roubadaMax) throw new Error(`POCAO_ROUBADA_MIN (${roubadaMin}) não pode ser maior que POCAO_ROUBADA_MAX (${roubadaMax}).`);
  return {
    roubadaMin,
    roubadaMax,
    roubadaPremio: inteiro('POCAO_ROUBADA_PREMIO', ambiente.POCAO_ROUBADA_PREMIO, 6000, 1, 1_000_000),
    roubadaPremioPorMil: inteiro('POCAO_ROUBADA_PREMIO_POR_MIL', ambiente.POCAO_ROUBADA_PREMIO_POR_MIL, 1, 0, 1000),
  };
}

function lerLivekit(ambiente: Ambiente): Config['livekit'] {
  const url = ambiente.LIVEKIT_URL?.trim().replace(/\/+$/, '');
  const chave = ambiente.LIVEKIT_API_KEY?.trim();
  const segredo = ambiente.LIVEKIT_API_SECRET?.trim();
  if (!url && !chave && !segredo) return undefined;
  if (!url || !chave || !segredo) throw new Error('Para a voz, defina LIVEKIT_URL, LIVEKIT_API_KEY e LIVEKIT_API_SECRET juntos.');
  if (!/^wss?:\/\//.test(url)) throw new Error(`LIVEKIT_URL deve começar com ws:// ou wss:// (recebido: ${url}).`);
  // Endereço que o servidor usa para falar com o LiveKit (ex.: http://livekit:7880 no docker-compose).
  const urlInterna = ambiente.LIVEKIT_URL_INTERNA?.trim().replace(/\/+$/, '') || url;
  if (!/^(wss?|https?):\/\//.test(urlInterna)) throw new Error(`LIVEKIT_URL_INTERNA deve começar com http(s):// ou ws(s):// (recebido: ${urlInterna}).`);
  return { url, urlInterna, chave, segredo };
}

function lerGif(ambiente: Ambiente): Config['gif'] {
  const chave = ambiente.KLIPY_API_KEY?.trim();
  if (!chave) return undefined;
  if (!/^[^\s/?#]{8,200}$/.test(chave)) throw new Error('KLIPY_API_KEY inválida (a chave vai no caminho da URL da Klipy: sem espaço, barra, ? ou #).');
  const outra = ambiente.KLIPY_URL?.trim().replace(/\/+$/, '');
  if (!outra) return { chave, base: 'https://api.klipy.com', hostsMidia: HOSTS_MIDIA_GIF, aceitarHttp: false };
  // Klipy falsa só nos testes: por engano em produção, a chave iria para outro endereço e o GIF aceitaria http.
  if (ambiente.KLIPY_FALSA !== '1') throw new Error('KLIPY_URL é só para testes (com KLIPY_FALSA=1). Tire-a da configuração do servidor.');
  if (!/^https?:\/\//.test(outra)) throw new Error(`KLIPY_URL deve começar com http(s):// (recebido: ${outra}).`);
  const host = new URL(outra).hostname.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return { chave, base: outra, hostsMidia: new RegExp(`${HOSTS_MIDIA_GIF.source}|^${host}$`), aceitarHttp: true };
}

/** Opções do yt-dlp que imprimem cabeçalhos (com os cookies) ou páginas inteiras: recusadas (A15). */
const OPCOES_VERBOSAS = ['--verbose', '--print-traffic', '--dump-headers', '--dump-pages', '--dump-intermediate-pages', '--write-pages'];
/** `-v` sozinho ou junto de outras opções curtas (`-qv`). */
const CURTA_VERBOSA = /^-[a-zA-Z]*v[a-zA-Z]*$/;

/**
 * Argumentos a mais do yt-dlp: MUSICA_YTDLP_ARGS (na imagem, o runtime de JavaScript) e, com MUSICA_POT_URL, o gerador de
 * token de origem do YouTube (contêiner bgutil, T-11), numa variável à parte para não perder os de MUSICA_YTDLP_ARGS.
 */
function extrasYtDlp(ambiente: Ambiente): string[] {
  const extras = (ambiente.MUSICA_YTDLP_ARGS ?? '').split(/\s+/).filter(Boolean);
  const verbosa = extras.find((a) => OPCOES_VERBOSAS.includes(a.split('=')[0]!) || CURTA_VERBOSA.test(a));
  if (verbosa) throw new Error(`MUSICA_YTDLP_ARGS não aceita ${verbosa}: o yt-dlp imprimiria os cookies no log.`);
  const pot = ambiente.MUSICA_POT_URL?.trim();
  if (pot) {
    if (!/^https?:\/\/[\w.-]+(:\d+)?\/?$/.test(pot)) throw new Error('MUSICA_POT_URL precisa ser http(s)://host[:porta] (ex.: http://bgutil:4416).');
    extras.push('--extractor-args', `youtubepot-bgutilhttp:base_url=${pot.replace(/\/$/, '')}`);
  }
  return extras;
}
