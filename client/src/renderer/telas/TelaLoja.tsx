import { useEffect, useRef, useState } from 'react';
import {
  ITENS_POCAO,
  ITENS_TEMA,
  NOMES_RARIDADE,
  QUALIDADES_VALE,
  SOM_DURACAO_MAX_MS,
  VALE_DIAS,
  chaveItem,
  type AudioLojaDto,
  type CatalogoLojaDto,
  type ItemLoja,
  type LojaEstadoDto,
  type MovimentoDto,
  type QualidadeVale,
  type Tema,
  type TemaLoja,
  type TipoPocao,
  type ResultadoPocaoDto,
  type RegrasBonusDto,
} from '@tofalando/shared';
import type { ClienteApi } from '../servicos/api';
import { FrascoPocao } from '../componentes/FrascoPocao';
import { explicarSequencia } from '../componentes/IndicadoresPontos';
import { SugerirAudio } from '../componentes/SugerirAudio';

interface Props {
  /** Saldo e itens da conta (chega no ola e a cada crédito ou compra). */
  estado: LojaEstadoDto;
  api: Pick<ClienteApi, 'loja' | 'comprarNaLoja' | 'extratoLoja' | 'comprarPocao' | 'meusEnvios' | 'sugerirAudio'>;
  /** relatar-bugs-e-melhorias: o servidor recebe envios (ola.recursos.envios). */
  comEnvios?: boolean;
  /** Muda a cada decisão recebida ou fechada: recarrega os áudios sugeridos e o catálogo. */
  atualizacaoEnvios?: number;
  /** pocoes-e-bonus: o servidor vende poções (ola.recursos.pocoes). */
  comPocoes?: boolean;
  /** explicar-bonus (RN-3, RN-4): números dos bônus do servidor; null = servidor antigo (texto sem números). */
  regrasBonus?: RegrasBonusDto | null;
  /** Base dos arquivos (prévia dos áudios). */
  servidorUrl?: string;
  /** Tema em uso (a prévia volta para ele). */
  temaAtual: Tema;
  aoUsarTema: (tema: Tema) => void;
  /** Resposta da compra: aplica na hora (o evento loja:estado também chega). */
  aoComprar: (estado: LojaEstadoDto) => void;
  aoVoltar: () => void;
}

const NOME_VALE: Record<QualidadeVale, string> = {
  '720p60': 'Transmitir em 720p60',
  '1080p30': 'Transmitir em 1080p30',
  '1080p60': 'Transmitir em 1080p60',
};
const DETALHE_VALE: Record<QualidadeVale, string> = {
  '720p60': 'tela mais fluida, ótima para jogos',
  '1080p30': 'mais nitidez, ótima para texto e código',
  '1080p60': 'nítida e fluida; também libera 720p60 e 1080p30',
};
const nomeTema = (id: TemaLoja) => ITENS_TEMA.find((t) => t.id === id)?.nome ?? id;
const segundos = (ms: number) => `${(ms / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} s`;
/** Junta páginas do extrato sem repetir (por id), do mais novo para o mais antigo. */
const juntar = (a: MovimentoDto[], b: MovimentoDto[]) => [...new Map([...a, ...b].map((m) => [m.id, m])).values()].sort((x, y) => y.id - x.id);
const formatoData = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'short',
  timeStyle: 'short',
});
const pontos = (n: number) => `${n.toLocaleString('pt-BR')} ${Math.abs(n) === 1 ? 'ponto' : 'pontos'}`;

const nomePocao = (id: string) => ITENS_POCAO.find((p) => p.id === id)?.nome ?? 'Poção';

/** O que se confirma: um item da loja ou uma poção. */
type Compra = ItemLoja | { tipo: 'pocao'; pocao: TipoPocao };

/** Texto do resultado de uma poção na compra (nunca a faixa do sorteio). */
export function textoResultadoPocao(tipo: TipoPocao, r: ResultadoPocaoDto | undefined, saldo: number): string {
  if (tipo === 'caos' && r) {
    if (r.escudoProtegeu) return `O caos ia tirar pontos, mas o escudo te protegeu. Saldo: ${pontos(saldo)}.`;
    if (r.valor > 0) return `O caos te deu +${pontos(r.valor)}! Saldo: ${pontos(saldo)}.`;
    if (r.valor < 0) return `O caos levou ${pontos(-r.valor)}. Saldo: ${pontos(saldo)}.`;
    return `O caos não mexeu no seu saldo. Saldo: ${pontos(saldo)}.`;
  }
  // larapio-premio-raro (RN-6): o prêmio raro (marcado pelo servidor só quando levou algo) vira "Golpe de mestre!".
  if (tipo === 'roubada' && r?.vitima)
    return r.valor > 0 ? `${r.premio ? 'Golpe de mestre! ' : ''}Você roubou ${pontos(r.valor)} de ${r.vitima.nome}!` : `${r.vitima.nome} não tinha nada para roubar.`;
  if (tipo === 'impulso') return 'Poção de impulso ativa: seus pontos em voz rendem mais.';
  if (tipo === 'grupo') return 'Poção de grupo ativa: todo mundo no seu canal ganha mais.';
  if (tipo === 'escudo') return 'Escudo guardado para a próxima poção do caos.';
  return 'Poção usada.';
}

/** Texto de uma linha do extrato. */
export function descreverMovimento(m: MovimentoDto): string {
  // relatar-bugs-e-melhorias (D-2): a recompensa é um ganho com item; o de voz não tem item.
  if (m.item === 'recompensa:bug') return 'Bug confirmado';
  if (m.item === 'recompensa:melhoria') return 'Melhoria sugerida';
  if (m.tipo === 'ganho') return 'Tempo em voz';
  if (m.tipo === 'caos') return m.escudo ? 'Poção do caos (o escudo protegeu)' : 'Poção do caos';
  if (m.tipo === 'roubo') {
    const outra = m.nomeOutraPessoa ?? 'alguém';
    if (m.valor === 0) return m.nomeOutraPessoa && m.item === null ? `Roubo sem pontos (${outra})` : 'Roubo sem pontos';
    return m.valor > 0 ? `Roubou de ${outra}` : `${outra} roubou de você`;
  }
  const [tipo, id] = (m.item ?? '').split(':');
  if (tipo === 'pocao') return nomePocao(id ?? '');
  if (tipo === 'tema') return `Tema ${nomeTema(id as TemaLoja)}`;
  if (tipo === 'vale') return `Vale de ${VALE_DIAS} dias: ${NOME_VALE[id as QualidadeVale] ?? id}`;
  if (tipo === 'audio') return m.nomeItem ? `Áudio: ${m.nomeItem}` : 'Áudio';
  return 'Compra';
}

/**
 * Pontos e loja: temas (para sempre) e vales de transmissão (7 dias, somam), com prévia do tema, confirmação e
 * extrato. Os preços vêm do servidor; o saldo também (o app nunca calcula pontos).
 */
export function TelaLoja({ estado, api, servidorUrl = '', temaAtual, aoUsarTema, aoComprar, aoVoltar, comPocoes = false, regrasBonus = null, comEnvios = false, atualizacaoEnvios = 0 }: Props) {
  const [catalogo, setCatalogo] = useState<CatalogoLojaDto | null>(null);
  const [tentativa, setTentativa] = useState(0);
  const [erroCatalogo, setErroCatalogo] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  // pocoes-animadas (RF-3): o aviso de uma poção leva o frasco dela.
  const [aviso, setAviso] = useState<{ texto: string; pocao?: TipoPocao } | null>(null);
  const [confirmando, setConfirmando] = useState<Compra | null>(null);
  const [comprando, setComprando] = useState(false);
  const [previa, setPrevia] = useState<TemaLoja | null>(null);
  const [extrato, setExtrato] = useState<MovimentoDto[] | null>(null);
  const [temMais, setTemMais] = useState(false);
  const [carregandoMais, setCarregandoMais] = useState(false);
  const [erroExtrato, setErroExtrato] = useState(false);
  const [tentativaExtrato, setTentativaExtrato] = useState(0);
  const titulo = useRef<HTMLHeadingElement>(null);
  /** Prévia de um áudio: toca só aqui (RN-12), sem passar pelo servidor nem pela chamada. */
  const previaAudio = useRef<HTMLAudioElement | null>(null);
  /** teste-de-microfone (item 64, RN-9): qual áudio está tocando ("Ouvir" vira "Pausar"). */
  const [tocandoId, setTocandoId] = useState<number | null>(null);
  useEffect(() => () => previaAudio.current?.pause(), []);
  function pausarPrevia() {
    previaAudio.current?.pause();
    previaAudio.current = null;
    setTocandoId(null);
  }
  function ouvir(a: AudioLojaDto) {
    // Ouvir outro para o anterior.
    pausarPrevia();
    // Só arquivos da própria instalação, e no máximo 10 s (como no soundboard).
    if (!/^\/files\/[\w-]+\.(mp3|ogg|wav)$/.test(a.url)) return setErro('Não foi possível tocar a prévia.');
    const el = new Audio(`${servidorUrl}${a.url}`);
    previaAudio.current = el;
    const acabou = () => {
      if (previaAudio.current !== el) return;
      previaAudio.current = null;
      setTocandoId(null);
    };
    el.onended = acabou;
    el.onpause = acabou;
    setTocandoId(a.id);
    void el.play().catch(() => {
      acabou();
      setErro('Não foi possível tocar a prévia.');
    });
    setTimeout(() => {
      el.pause();
      acabou();
    }, SOM_DURACAO_MAX_MS);
  }
  const audioDe = (id: number) => catalogo?.audios?.find((a) => a.id === id);
  const nomeItem = (item: Compra) =>
    item.tipo === 'pocao'
      ? item.pocao === 'escudo'
        ? 'o escudo'
        : `a ${nomePocao(item.pocao).toLowerCase()}`
      : item.tipo === 'tema' ? `o tema ${nomeTema(item.tema)}` : item.tipo === 'vale' ? `o vale ${NOME_VALE[item.qualidade]}` : (() => {
          const a = audioDe(item.audioId);
          return a ? `o áudio ${a.nome} (${NOMES_RARIDADE[a.raridade]})` : 'o áudio';
        })();
  /** Botão que abriu a confirmação: o foco volta para ele ao fechar. */
  const origem = useRef<HTMLButtonElement | null>(null);

  useEffect(() => titulo.current?.focus(), []);

  useEffect(() => {
    let vivo = true;
    api
      .loja()
      .then((c) => vivo && setCatalogo(c))
      .catch((e: unknown) => vivo && setErroCatalogo(e instanceof Error ? e.message : 'Não foi possível abrir a loja.'));
    return () => {
      vivo = false;
    };
  }, [api, tentativa, atualizacaoEnvios]);

  // Extrato: a primeira página chega ao abrir e de novo quando o saldo muda (ganho de voz ou compra); junta por id,
  // sem perder as páginas antigas já abertas com "Ver mais".
  useEffect(() => {
    let vivo = true;
    api
      .extratoLoja()
      .then((r) => {
        if (!vivo) return;
        setErroExtrato(false);
        setExtrato((atual) => {
          if (atual === null) setTemMais(r.movimentos.length >= 50);
          return juntar(atual ?? [], r.movimentos);
        });
      })
      .catch(() => vivo && setErroExtrato(true));
    return () => {
      vivo = false;
    };
  }, [api, estado.saldo, tentativaExtrato]);

  // Prévia: troca o tema do app sem gravar; sair (ou fechar a loja) volta ao tema em uso.
  useEffect(() => {
    if (!previa) return;
    document.documentElement.dataset.tema = previa;
    return () => {
      document.documentElement.dataset.tema = temaAtual;
    };
  }, [previa, temaAtual]);

  const precoDe = (item: Compra): number | undefined =>
    catalogo
      ? item.tipo === 'pocao'
        ? catalogo.precos.pocoes?.[item.pocao]
        : item.tipo === 'tema'
        ? catalogo.precos.tema
        : item.tipo === 'vale'
          ? catalogo.precos.vales[item.qualidade]
          : (() => {
              const a = audioDe(item.audioId);
              return a ? catalogo.precos.audios?.[a.raridade] : undefined;
            })()
      : undefined;

  async function confirmar() {
    if (!confirmando) return;
    const item = confirmando;
    setComprando(true);
    setErro(null);
    setAviso(null);
    try {
      if (item.tipo === 'pocao') {
        if (!api.comprarPocao) throw new Error('Este servidor não vende poções.');
        const r = await api.comprarPocao(item.pocao);
        aoComprar(r.estado);
        setAviso({ texto: textoResultadoPocao(item.pocao, r.resultado, r.estado.saldo), pocao: item.pocao });
        fecharConfirmacao();
        return;
      }
      const novo = await api.comprarNaLoja(item);
      aoComprar(novo);
      setAviso({
        texto:
          item.tipo === 'tema'
            ? `${nomeTema(item.tema)} é seu.`
            : item.tipo === 'vale'
              ? `${NOME_VALE[item.qualidade]} liberado.`
              : `${audioDe(item.audioId)?.nome ?? 'O áudio'} é seu. Toque em Meus sons, no soundboard.`,
      });
      fecharConfirmacao();
      setPrevia(null);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível comprar.');
      fecharConfirmacao();
    } finally {
      setComprando(false);
    }
  }

  function fecharConfirmacao() {
    setConfirmando(null);
    origem.current?.focus();
  }

  /** pocoes-e-bonus (RF-3): por que a poção não pode ser comprada agora (fora o saldo). */
  const bloqueioPocao = (p: TipoPocao): string | null =>
    (p === 'caos' && estado.bloqueiosHoje?.caos) || (p === 'roubada' && estado.bloqueiosHoje?.roubada)
      ? 'Já usada hoje'
      : p === 'escudo' && estado.escudo
        ? 'Você já tem um escudo'
        : null;

  function botaoComprar(item: Compra) {
    const preco = precoDe(item);
    if (preco === undefined) return null;
    const falta = preco - estado.saldo;
    const bloqueio = item.tipo === 'pocao' ? bloqueioPocao(item.pocao) : null;
    const motivo = bloqueio ?? (falta > 0 ? `Faltam ${pontos(falta)}` : null);
    return (
      <button
        type="button"
        disabled={motivo !== null}
        title={motivo ?? undefined}
        onClick={(e) => {
          origem.current = e.currentTarget;
          setConfirmando(item);
        }}
      >
        {motivo ?? `Comprar por ${pontos(preco)}`}
      </button>
    );
  }

  async function carregarMais() {
    const ultimo = extrato?.at(-1);
    if (!ultimo || carregandoMais) return;
    setCarregandoMais(true);
    try {
      const r = await api.extratoLoja(ultimo.id);
      setExtrato((atual) => juntar(atual ?? [], r.movimentos));
      setTemMais(r.movimentos.length >= 50);
    } catch {
      setErroExtrato(true);
    } finally {
      setCarregandoMais(false);
    }
  }

  return (
    <div className="painel tela-loja">
      <div className="painel-topo">
        <h1 ref={titulo} tabIndex={-1}>
          Loja
        </h1>
        <button type="button" className="secundario" onClick={aoVoltar}>
          Voltar
        </button>
      </div>
      <div className="loja-saldo" aria-live="polite">
        <span className="loja-estrela" aria-hidden="true" />
        <div>
          <strong data-testid="saldo-loja">{pontos(estado.saldo)}</strong>
          <span className="suave">{estado.tudoLiberado ? 'Você é o administrador: tudo liberado.' : 'Seu saldo vale em todos os servidores e não expira.'}</span>
        </div>
      </div>
      <section className="loja-como" aria-labelledby="titulo-como-ganhar">
        <h2 id="titulo-como-ganhar">Como ganhar pontos</h2>
        <ul>
          <li>
            <strong>{pontos(catalogo?.pontosPorMinuto ?? 1)} por minuto</strong> numa sala de voz com pelo menos mais uma pessoa. Conta só o minuto completo.
          </li>
          <li>Microfone mudo também conta. Com o fone desligado (sem ouvir), não conta.</li>
          <li>Sozinho na sala, ou só com o ToOuvini, não conta.</li>
          <li>Se a sua conexão cair, a contagem para até você voltar.</li>
          <li>Os pontos aparecem no seu painel, ao lado da estrela, assim que entram.</li>
          {comPocoes && (
            <>
              <li>
                Transmitir a tela jogando rende {regrasBonus ? <strong>+{regrasBonus.transmissaoPct}%</strong> : 'mais'}: para o jogo contar, ligue{' '}
                <strong>Mostrar o jogo que estou jogando</strong> em Configurações, Atividade.
              </li>
              <li>Jogar o mesmo jogo que alguém do canal também rende {regrasBonus ? <strong>+{regrasBonus.juntosPct}%</strong> : 'mais'}.</li>
              <li>
                <strong>Sequência:</strong> {explicarSequencia(regrasBonus)}
              </li>
            </>
          )}
          {comEnvios && <li>Achou um bug ou tem uma ideia? No menu da engrenagem, abra Relatar bug ou sugerir: também rende pontos.</li>}
        </ul>
      </section>
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
      {aviso && (
        <p className={aviso.pocao ? 'aviso-ok loja-aviso-pocao' : 'aviso-ok'} role="status">
          {aviso.pocao && <FrascoPocao tipo={aviso.pocao} tamanho="mini" />}
          <span>{aviso.texto}</span>
        </p>
      )}
      {erroCatalogo && (
        <div className="linha-botoes">
          <p className="erro" role="alert">
            {erroCatalogo}
          </p>
          <button
            type="button"
            className="secundario"
            onClick={() => {
              setErroCatalogo(null);
              setTentativa((n) => n + 1);
            }}
          >
            Tentar de novo
          </button>
        </div>
      )}
      {!catalogo && !erroCatalogo && <p className="suave">Carregando a loja…</p>}

      {catalogo && (
        <>
          <h2>Temas</h2>
          <p className="suave">São seus para sempre. Troque quando quiser em Configurações, Aparência.</p>
          <ul className="loja-grade">
            {ITENS_TEMA.map((t) => {
              const meu = estado.tudoLiberado || estado.temas.includes(t.id);
              return (
                <li key={t.id} className="loja-item">
                  <div className="loja-amostra" data-tema={t.id} aria-hidden="true">
                    <span className="loja-amostra-titulo">{t.nome}</span>
                    <span className="loja-amostra-barra" />
                    <span className="loja-amostra-botao">Aa</span>
                  </div>
                  <div className="loja-item-texto">
                    <h3>{t.nome}</h3>
                    <p className="suave">{t.descricao}</p>
                  </div>
                  <div className="linha-botoes">
                    {meu ? (
                      <>
                        <span className="selo">{estado.tudoLiberado ? 'Liberado (administrador)' : 'Seu'}</span>
                        {temaAtual === t.id ? (
                          <span className="suave">Em uso</span>
                        ) : (
                          <button
                            type="button"
                            className="secundario"
                            onClick={() => {
                              setPrevia(null);
                              aoUsarTema(t.id);
                            }}
                          >
                            Usar agora
                          </button>
                        )}
                      </>
                    ) : (
                      <>
                        <button type="button" className="secundario" onClick={() => setPrevia(t.id)}>
                          Ver prévia
                        </button>
                        {botaoComprar({ tipo: 'tema', tema: t.id })}
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>

          <h2>Vales de transmissão</h2>
          <p className="suave">
            Cada vale dura {VALE_DIAS} dias; comprar de novo soma mais {VALE_DIAS} dias. Os cargos que já liberam a qualidade continuam valendo.
          </p>
          <ul className="loja-grade">
            {QUALIDADES_VALE.map((q) => {
              const vale = estado.vales.find((v) => v.qualidade === q);
              return (
                <li key={q} className="loja-item">
                  <div className="loja-item-texto">
                    <h3>{NOME_VALE[q]}</h3>
                    <p className="suave">{DETALHE_VALE[q]}</p>
                    {vale && <p className="loja-validade">Vale até {formatoData.format(vale.expiraEm)}</p>}
                  </div>
                  <div className="linha-botoes">{estado.tudoLiberado ? <span className="selo">Liberado (administrador)</span> : botaoComprar({ tipo: 'vale', qualidade: q })}</div>
                </li>
              );
            })}
          </ul>

          {comPocoes && catalogo.precos.pocoes && (
            <>
              <h2>Poções</h2>
              <p className="suave">Cada poção vale na hora da compra.</p>
              <ul className="loja-grade loja-pocoes">
                {ITENS_POCAO.map((p) => (
                  <li key={p.id} className={`loja-item pocao-${p.id}`}>
                    <FrascoPocao tipo={p.id} />
                    <div className="loja-item-texto">
                      <h3>{p.nome}</h3>
                      <p className="suave">{p.descricao}</p>
                    </div>
                    <div className="linha-botoes">{botaoComprar({ tipo: 'pocao', pocao: p.id })}</div>
                  </li>
                ))}
              </ul>
            </>
          )}

          {catalogo.audios && (
            <>
              <h2>Áudios</h2>
              <p className="suave">São seus para sempre e tocam no soundboard de qualquer servidor, em Meus sons. O preço vem da raridade.</p>
              {catalogo.audios.length === 0 ? (
                <p className="suave">Nenhum áudio à venda por enquanto.</p>
              ) : (
                <ul className="loja-grade loja-audios">
                  {catalogo.audios.map((a) => {
                    const meu = estado.tudoLiberado || !!estado.audiosIds?.includes(a.id);
                    return (
                      <li key={a.id} className={`loja-item loja-audio raridade-${a.raridade}`}>
                        <div className="loja-item-texto">
                          <h3>{a.nome}</h3>
                          <p className="suave">
                            <span className="raridade-nome">{NOMES_RARIDADE[a.raridade]}</span> · {segundos(a.duracaoMs)}
                          </p>
                        </div>
                        <div className="linha-botoes">
                          {tocandoId === a.id ? (
                            <button type="button" className="secundario" aria-label={`Pausar ${a.nome}`} onClick={pausarPrevia}>
                              Pausar
                            </button>
                          ) : (
                            <button type="button" className="secundario" aria-label={`Ouvir ${a.nome}`} onClick={() => ouvir(a)}>
                              Ouvir
                            </button>
                          )}
                          {meu ? <span className="selo">{estado.tudoLiberado ? 'Liberado (administrador)' : 'Comprado'}</span> : botaoComprar({ tipo: 'audio', audioId: a.id })}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
              {/* O administrador da instalação cadastra direto em Áudios da loja. */}
              {comEnvios && !estado.tudoLiberado && api.meusEnvios && api.sugerirAudio && (
                <SugerirAudio api={api as Required<Pick<ClienteApi, 'meusEnvios' | 'sugerirAudio'>>} servidorUrl={servidorUrl} atualizacao={atualizacaoEnvios} />
              )}
            </>
          )}
        </>
      )}

      <h2>Extrato</h2>
      {erroExtrato && (
        <div className="linha-botoes">
          <p className="erro" role="alert">
            Não foi possível carregar o extrato.
          </p>
          <button type="button" className="secundario" onClick={() => setTentativaExtrato((n) => n + 1)}>
            Tentar de novo
          </button>
        </div>
      )}
      {extrato === null ? (
        !erroExtrato && <p className="suave">Carregando…</p>
      ) : extrato.length === 0 ? (
        <p className="suave">Nada por aqui ainda. Entre numa sala de voz com alguém para começar a ganhar.</p>
      ) : (
        <ul className="loja-extrato" aria-label="Extrato">
          {extrato.map((m) => (
            <li key={m.id} className={m.tipo}>
              <time>{formatoData.format(m.em)}</time>
              <span>{descreverMovimento(m)}</span>
              <strong>{m.valor > 0 ? `+${m.valor}` : `−${Math.abs(m.valor)}`}</strong>
            </li>
          ))}
        </ul>
      )}
      {temMais && (
        <button type="button" className="secundario" disabled={carregandoMais} onClick={() => void carregarMais()}>
          {carregandoMais ? 'Carregando…' : 'Ver mais'}
        </button>
      )}

      {previa && (
        <div className="loja-previa" role="region" aria-label="Prévia do tema">
          <span>
            Prévia: <strong>{nomeTema(previa)}</strong>
          </span>
          {botaoComprar({ tipo: 'tema', tema: previa })}
          <button type="button" className="secundario" onClick={() => setPrevia(null)}>
            Sair da prévia
          </button>
        </div>
      )}

      {confirmando && (
        <div
          className="dialogo-fundo"
          role="presentation"
          onKeyDown={(e) => {
            if (e.key === 'Escape' && !comprando) {
              e.stopPropagation();
              fecharConfirmacao();
            }
          }}
        >
          <div className="dialogo cartao" role="dialog" aria-modal="true" aria-label="Confirmar compra">
            <h2>Confirmar compra</h2>
            {confirmando.tipo === 'pocao' && <FrascoPocao tipo={confirmando.pocao} tamanho="grande" />}
            <p>
              Comprar <strong>{nomeItem(confirmando)}</strong> por {pontos(precoDe(confirmando) ?? 0)}?
            </p>
            <p className="suave">
              Compra não tem devolução.
              {confirmando.tipo === 'vale' ? ` O vale dura ${VALE_DIAS} dias (soma ao que você já tem).` : ''}
            </p>
            <div className="dialogo-acoes">
              <button type="button" className="secundario" autoFocus onClick={fecharConfirmacao} disabled={comprando}>
                Cancelar
              </button>
              <button type="button" onClick={() => void confirmar()} disabled={comprando} data-item={confirmando.tipo === 'pocao' ? `pocao:${confirmando.pocao}` : chaveItem(confirmando)}>
                {comprando ? 'Comprando…' : 'Comprar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
