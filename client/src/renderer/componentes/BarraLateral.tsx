import { Icone } from './Icone';
import { useContext, useEffect, useRef, useState } from 'react';
import { ContextoPerfil } from './ContextoPerfil';
import type { AmizadeDto, AtividadeDto, CanalDto, DmDto, TipoCanal, TransmissaoDto, UsuarioDto, VozEstadoDto, StatusVisivel } from '@tofalando/shared';
import { Avatar } from './Avatar';
import { StatusPonto } from './StatusPonto';
import { FormNome } from './FormNome';
import { textosAtividade } from '../estado/atividade';

interface Props {
  /** Esconde a barra (o botão fica no topo dela; para mostrar de novo, o botão vai para o topo da conversa). */
  aoEsconder?: () => void;
  /** O que a barra mostra: canais (texto e voz) ou as conversas diretas. Sem `aoMudarAba`, a barra controla sozinha. */
  aba?: AbaBarra;
  aoMudarAba?: (aba: AbaBarra) => void;
  /** Começar conversa direta com alguém (amigo ou "Nova conversa" na aba Amigos). */
  aoConversarCom?: (usuarioId: number) => void;
  /** Amigos e pedidos (valem em todos os servidores) e as ações de amizade. */
  amizades?: AmizadeDto[];
  aoPedirAmizade?: (usuarioId: number) => void;
  aoAceitarAmizade?: (usuarioId: number) => void;
  aoRemoverAmizade?: (usuarioId: number) => void;
  /** Clique direito numa pessoa (na sala de voz): abre o menu dela (volume, mensagem, amizade). */
  aoMenuPessoa?: (usuarioId: number, x: number, y: number) => void;
  /** mover-e-afk: sala de AFK do servidor (ícone próprio). */
  afkCanalId?: number | null;
  /** mover-e-afk (RF-2): quem pode mover arrasta o nome de alguém para outra sala (o servidor confere tudo). */
  aoMover?: (usuarioId: number, canalVozId: number) => void;
  nomeServidor: string;
  canais: CanalDto[];
  canalAtivo: number | null;
  ehAdmin: boolean;
  aoAbrir: (id: number) => void;
  aoCriar: (tipo: TipoCanal, nome: string) => Promise<string | null>;
  aoRenomear: (id: number, nome: string) => Promise<string | null>;
  aoRemover: (id: number) => Promise<string | null>;
  dms: DmDto[];
  usuarios: UsuarioDto[];
  dmAtiva: number | null;
  aoAbrirDm: (id: number) => void;
  /** RF-12: não lidas por conversa ("c:<id>" / "d:<id>"). */
  naoLidas?: Partial<Record<string, number>>;
  /** RF-13: quem está em cada canal de voz, quem fala e onde eu estou. */
  voz?: VozEstadoDto[];
  falando?: number[];
  minhaVoz?: number | null;
  servidorUrl?: string;
  aoEntrarVoz?: (canalId: number) => void;
  /** RF-19/RF-38: ajustes de quem está no meu canal de voz (só neste computador). */
  euId?: number;
  pessoasVoz?: { volumes: Record<string, number>; silenciados: number[] };
  aoVolumePessoa?: (usuarioId: number, volume: number) => void;
  aoSilenciarPessoa?: (usuarioId: number, silenciar: boolean) => void;
  /** RF-37: status de quem não está offline. */
  presencas?: Partial<Record<number, StatusVisivel>>;
  /** Atividade (jogo, música) de quem mostra; aparece na aba Amigos (correcoes-atividade, RF-1). */
  atividades?: Partial<Record<number, AtividadeDto>>;
  /** RF-40: conversas com notificações silenciadas ("c:<id>"/"d:<id>"). */
  silenciadas?: string[];
  /** RN-10: quem transmite a tela em cada canal de voz. */
  transmissoes?: TransmissaoDto[];
  /** reordenar-canais (RN-1): só vem com "Gerenciar canais"; leva o canal para a posição (1 = primeiro) do seu tipo. */
  aoMoverCanal?: (id: number, posicao: number) => Promise<string | null> | void;
}

/** Bolinha com o número de não lidas (99+ acima disso). */
export type AbaBarra = 'canais' | 'diretas';

function Contador({ n }: { n: number | undefined }) {
  if (!n) return null;
  return (
    <span className="contador">
      <span aria-hidden="true">{n > 99 ? '99+' : n}</span>
      <span className="so-leitor">{`${n} não ${n === 1 ? 'lida' : 'lidas'}`}</span>
    </span>
  );
}

/** RF-40: ícone de conversa silenciada (o estado completo fica no botão do topo da conversa). */
function Silenciada() {
  return (
    <>
      <span className="silenciada" title="Notificações silenciadas" aria-hidden="true">
        <Icone nome="sinoDesligado" tamanho={14} />
      </span>
      <span className="so-leitor">, silenciada</span>
    </>
  );
}

const TITULOS: Record<TipoCanal, string> = {
  texto: 'Canais de texto',
  voz: 'Canais de voz',
};

/** Canal de voz na barra: renomear (qualquer membro) e remover (só administrador, com confirmação). */
interface PropsItemVoz extends Pick<
  Props,
  'ehAdmin' | 'aoRenomear' | 'aoRemover' | 'aoEntrarVoz' | 'servidorUrl' | 'euId' | 'pessoasVoz' | 'aoVolumePessoa' | 'aoSilenciarPessoa' | 'aoMenuPessoa' | 'aoMover'
> {
  afk?: boolean;
  canal: CanalDto;
  presentes: {
    usuario: UsuarioDto;
    estado: VozEstadoDto;
    falando: boolean;
    transmite: boolean;
  }[];
  aqui: boolean;
}

/** Quem está no canal de voz, com o indicador de fala (RF-13) e ícones de mute/deafen. */
/** Volume (0–200%) e silenciar uma pessoa, só neste computador (RF-19, RF-38). */
function AjustesPessoa({
  usuario,
  volume,
  silenciado,
  aoVolume,
  aoSilenciar,
}: {
  usuario: UsuarioDto;
  volume: number;
  silenciado: boolean;
  aoVolume: (v: number) => void;
  aoSilenciar: (s: boolean) => void;
}) {
  const nome = usuario.nomeExibicao;
  const porcento = Math.round(volume * 100);
  return (
    <div className="ajustes-pessoa" role="group" id={`ajustes-${usuario.id}`} aria-label={`Ajustes de voz de ${nome}`}>
      <label htmlFor={`volume-${usuario.id}`}>
        Volume de {nome}{' '}
        <span className="suave" aria-hidden="true">
          {porcento}%
        </span>
      </label>
      <input
        id={`volume-${usuario.id}`}
        type="range"
        min={0}
        max={200}
        step={5}
        value={porcento}
        aria-valuetext={`${porcento}%`}
        onChange={(e) => aoVolume(Number(e.target.value) / 100)}
      />
      <button type="button" className={silenciado ? 'perigo' : 'secundario'} aria-pressed={silenciado} onClick={() => aoSilenciar(!silenciado)}>
        Silenciar {nome}
      </button>
    </div>
  );
}

function PresentesVoz({
  canal,
  presentes,
  servidorUrl,
  aqui,
  euId,
  pessoasVoz,
  aoVolumePessoa,
  aoSilenciarPessoa,
  aoMenuPessoa,
  aoMover,
}: Pick<PropsItemVoz, 'canal' | 'presentes' | 'servidorUrl' | 'aqui' | 'euId' | 'pessoasVoz' | 'aoVolumePessoa' | 'aoSilenciarPessoa' | 'aoMenuPessoa' | 'aoMover'>) {
  const [abertos, setAbertos] = useState<number | null>(null);
  if (presentes.length === 0) return null;
  return (
    <ul className="presentes-voz" aria-label={`Na voz em ${canal.nome}`}>
      {presentes.map(({ usuario, estado, falando, transmite }) => {
        const silenciado = !!pessoasVoz?.silenciados.includes(usuario.id);
        // Só ajusta quem eu ouço: gente do meu canal, menos eu.
        const ajustavel = aqui && usuario.id !== euId && !!aoVolumePessoa && !!aoSilenciarPessoa;
        return (
          <li
            key={usuario.id}
            className={falando ? 'falando' : undefined}
            draggable={!!aoMover && usuario.id !== euId}
            onDragStart={
              aoMover && usuario.id !== euId
                ? (e) => {
                    e.dataTransfer.setData(TIPO_ARRASTO_PESSOA, String(usuario.id));
                    e.dataTransfer.effectAllowed = 'move';
                  }
                : undefined
            }
            aria-label={`${usuario.nomeExibicao}${falando ? ', falando' : ''}`}
            onContextMenu={
              aoMenuPessoa
                ? (e) => {
                    e.preventDefault();
                    aoMenuPessoa(usuario.id, e.clientX, e.clientY);
                  }
                : undefined
            }
          >
            <Avatar usuario={usuario} servidorUrl={servidorUrl ?? ''} tamanho={20} />
            <span className="nome">{usuario.nomeExibicao}</span>
            {silenciado && aqui && (
              <span role="img" title="Silenciado por você" aria-label="silenciado por você" className="silenciado">
                <Icone nome="sinoDesligado" tamanho={14} />
              </span>
            )}
            {transmite && (
              <span role="img" title="Transmitindo a tela" aria-label="transmitindo a tela">
                <Icone nome="tela" tamanho={14} />
              </span>
            )}
            {estado.camera && (
              <span role="img" title="Câmera ligada" aria-label="câmera ligada">
                <Icone nome="camera" tamanho={14} />
              </span>
            )}
            {estado.surdo ? (
              <span role="img" title="Sem áudio" aria-label="sem áudio">
                <Icone nome="foneDesligado" tamanho={14} />
              </span>
            ) : (
              estado.mudo && (
                <span role="img" title="Microfone desligado" aria-label="microfone desligado">
                  <Icone nome="microfoneDesligado" tamanho={14} />
                </span>
              )
            )}
            {ajustavel && (
              <button
                type="button"
                className="icone"
                aria-expanded={abertos === usuario.id}
                aria-controls={abertos === usuario.id ? `ajustes-${usuario.id}` : undefined}
                aria-label={`Ajustes de voz de ${usuario.nomeExibicao}`}
                title="Volume e silenciar"
                onClick={() => setAbertos(abertos === usuario.id ? null : usuario.id)}
              >
                ⋯
              </button>
            )}
            {ajustavel && abertos === usuario.id && (
              <AjustesPessoa
                usuario={usuario}
                volume={pessoasVoz?.volumes[String(usuario.id)] ?? 1}
                silenciado={silenciado}
                aoVolume={(v) => aoVolumePessoa!(usuario.id, v)}
                aoSilenciar={(sim) => aoSilenciarPessoa!(usuario.id, sim)}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Arrastar uma pessoa da lista de voz para outra sala (mover-e-afk). */
export const TIPO_ARRASTO_PESSOA = 'application/x-tofalany-pessoa';
/** Arrastar um canal na lista do seu tipo (reordenar-canais); o tipo vai no fim ("…-texto" / "…-voz"). */
const TIPO_ARRASTO_CANAL = 'application/x-tofalany-canal-';

function ItemVoz({ canal, ehAdmin, aoRenomear, aoRemover, aoEntrarVoz, presentes, aqui, servidorUrl, afk = false, ...pessoas }: PropsItemVoz) {
  const [alvoArrasto, setAlvoArrasto] = useState(false);
  const [modo, setModo] = useState<'ver' | 'renomear' | 'remover'>('ver');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  if (modo === 'renomear') {
    return (
      <FormNome
        rotulo={`Novo nome do canal de voz ${canal.nome}`}
        inicial={canal.nome}
        textoBotao="Salvar"
        aoCancelar={() => setModo('ver')}
        aoEnviar={async (nome) => {
          const falha = await aoRenomear(canal.id, nome);
          if (!falha) setModo('ver');
          return falha;
        }}
      />
    );
  }

  const aceitaPessoa = (e: React.DragEvent) => !!pessoas.aoMover && e.dataTransfer.types.includes(TIPO_ARRASTO_PESSOA);
  return (
    <div
      className={`item-voz${alvoArrasto ? ' alvo-arrasto' : ''}`}
      onDragOver={(e) => {
        if (!aceitaPessoa(e)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        setAlvoArrasto(true);
      }}
      onDragLeave={() => setAlvoArrasto(false)}
      onDrop={(e) => {
        setAlvoArrasto(false);
        if (!aceitaPessoa(e)) return;
        e.preventDefault();
        const id = Number(e.dataTransfer.getData(TIPO_ARRASTO_PESSOA));
        if (Number.isInteger(id) && id > 0 && !presentes.some((p) => p.usuario.id === id)) pessoas.aoMover?.(id, canal.id);
      }}
    >
      <button
        type="button"
        className={`canal voz${aqui ? ' ativo' : ''}${afk ? ' afk' : ''}`}
        aria-current={aqui ? 'true' : undefined}
        aria-label={aqui ? `${canal.nome}, você está aqui` : `Entrar no canal de voz ${canal.nome}`}
        title={aqui ? 'Você está neste canal' : 'Entrar'}
        onClick={() => {
          if (!aqui) aoEntrarVoz?.(canal.id);
        }}
      >
        {afk ? <Icone nome="lua" tamanho={16} /> : <Icone nome="altoFalante" tamanho={16} />} {canal.nome}
        {afk && <span className="visualmente-oculto"> (sala de AFK)</span>}
      </button>
      {modo === 'ver' ? (
        <span className="item-acoes">
          <button type="button" className="icone" aria-label={`Renomear canal de voz ${canal.nome}`} title="Renomear" onClick={() => setModo('renomear')}>
            <Icone nome="lapis" tamanho={14} />
          </button>
          {ehAdmin && (
            <button type="button" className="icone" aria-label={`Remover canal de voz ${canal.nome}`} title="Remover" onClick={() => setModo('remover')}>
              ×
            </button>
          )}
        </span>
      ) : (
        <span className="confirmar" role="group" aria-label={`Confirmar remoção de ${canal.nome}`}>
          <button
            type="button"
            className="perigo"
            disabled={enviando}
            onClick={async () => {
              setEnviando(true);
              const falha = await aoRemover(canal.id);
              setEnviando(false);
              setErro(falha);
              setModo('ver');
            }}
          >
            Confirmar remoção
          </button>
          <button type="button" className="secundario" onClick={() => setModo('ver')}>
            Cancelar
          </button>
        </span>
      )}
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
      <PresentesVoz canal={canal} presentes={presentes} servidorUrl={servidorUrl} aqui={aqui} {...pessoas} />
    </div>
  );
}

/** RF-7: lista de canais de texto e de voz; qualquer membro cria e renomeia, só administrador remove (RN-7). */
export function BarraLateral({
  nomeServidor,
  canais,
  canalAtivo,
  ehAdmin,
  aoAbrir,
  aoCriar,
  aoRenomear,
  aoRemover,
  dms,
  usuarios,
  dmAtiva,
  aoAbrirDm,
  naoLidas = {},
  voz = [],
  falando = [],
  minhaVoz = null,
  euId,
  pessoasVoz,
  aoVolumePessoa,
  aoSilenciarPessoa,
  servidorUrl,
  aoEntrarVoz,
  presencas = {},
  atividades = {},
  silenciadas = [],
  transmissoes = [],
  aoEsconder,
  aba: abaControlada,
  aoMudarAba,
  aoConversarCom,
  amizades = [],
  aoPedirAmizade,
  aoAceitarAmizade,
  aoRemoverAmizade,
  aoMenuPessoa,
  afkCanalId = null,
  aoMover,
  aoMoverCanal,
}: Props) {
  const [abaLocal, setAbaLocal] = useState<AbaBarra>('canais');
  const aba = abaControlada ?? abaLocal;
  const mudarAba = (a: AbaBarra) => (aoMudarAba ? aoMudarAba(a) : setAbaLocal(a));
  const soma = (prefixo: string) => Object.entries(naoLidas).reduce((t, [k, n]) => (k.startsWith(prefixo) ? t + (n ?? 0) : t), 0);
  const naoLidasCanais = soma('c:');
  const naoLidasDiretas = soma('d:');
  const [criando, setCriando] = useState<TipoCanal | null>(null);
  // reordenar-canais (RF-1): arrastar canais dentro da lista do seu tipo; a marca mostra onde cai.
  const [alvoCanal, setAlvoCanal] = useState<{ id: number; onde: 'antes' | 'depois' } | null>(null);
  const [erroMover, setErroMover] = useState<{ tipo: TipoCanal; texto: string } | null>(null);
  const inicioArrasto = useRef<Element | null>(null);
  // reordenar-canais (RF-2): menu do canal (clique direito, tecla de menu ou Shift+F10) com "Mover para cima/baixo".
  const [menuCanal, setMenuCanal] = useState<{ id: number; x: number; y: number } | null>(null);
  const caixaMenuCanal = useRef<HTMLDivElement>(null);
  const origemMenuCanal = useRef<HTMLElement | null>(null);
  const fecharMenuCanal = (devolverFoco: boolean) => {
    setMenuCanal(null);
    if (devolverFoco && origemMenuCanal.current?.isConnected) origemMenuCanal.current.focus();
  };
  useEffect(() => {
    if (!menuCanal) return;
    const fora = (e: MouseEvent) => {
      if (!caixaMenuCanal.current?.contains(e.target as Node)) setMenuCanal(null);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setMenuCanal(null);
      if (origemMenuCanal.current?.isConnected) origemMenuCanal.current.focus();
    };
    document.addEventListener('mousedown', fora);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', fora);
      document.removeEventListener('keydown', esc);
    };
  }, [menuCanal]);
  const abrirMenuCanal = (c: CanalDto, lista: CanalDto[]) => (e: React.MouseEvent<HTMLElement>) => {
    // O menu da pessoa (dentro da sala) já tratou o clique; canal sozinho no tipo não tem para onde ir.
    if (!aoMoverCanal || e.defaultPrevented || lista.length < 2) return;
    // Clique direito no campo de renomear: fica o menu do sistema (copiar, colar).
    if (e.target instanceof Element && e.target.closest('form, input, textarea')) return;
    e.preventDefault();
    origemMenuCanal.current = e.target instanceof HTMLElement ? e.target : null;
    const r = e.currentTarget.getBoundingClientRect();
    // Dentro da janela, mesmo no último canal ou com a barra estreita (menu de 280 px, dois itens).
    setMenuCanal({ id: c.id, x: Math.max(0, Math.min(r.left + 16, window.innerWidth - 288)), y: Math.max(0, Math.min(r.bottom, window.innerHeight - 110)) });
  };
  const canalMenu = menuCanal ? canais.find((c) => c.id === menuCanal.id) : undefined;
  const listaMenu = canalMenu ? canais.filter((c) => c.tipo === canalMenu.tipo) : [];
  const posicaoMenu = canalMenu ? listaMenu.findIndex((c) => c.id === canalMenu.id) + 1 : 0;
  const moverPeloMenu = (posicao: number) => {
    if (!canalMenu) return;
    fecharMenuCanal(true);
    void moverCanal(canalMenu.tipo, canalMenu.id, posicao);
  };
  async function moverCanal(tipo: TipoCanal, id: number, posicao: number) {
    const falha = await aoMoverCanal?.(id, posicao);
    setErroMover(falha ? { tipo, texto: falha } : null);
  }
  const arrastavelCanal = (c: CanalDto, lista: CanalDto[]) => {
    if (!aoMoverCanal) return {};
    const tipoArrasto = TIPO_ARRASTO_CANAL + c.tipo;
    const onde = (e: React.DragEvent<HTMLElement>) => {
      const r = e.currentTarget.getBoundingClientRect();
      return (e.clientY - r.top) / (r.height || 1) < 0.5 ? ('antes' as const) : ('depois' as const);
    };
    return {
      draggable: true,
      // Onde o arrasto começou: o navegador sobe até o <li> do canal mesmo quando o nome da pessoa não é arrastável.
      onMouseDown: (e: React.MouseEvent<HTMLElement>) => {
        inicioArrasto.current = e.target as Element;
      },
      onDragStart: (e: React.DragEvent<HTMLElement>) => {
        // RF-5: arrastar uma pessoa (arrastável) de dentro da sala é o arrasto dela, não o da sala.
        if (e.target !== e.currentTarget) return;
        // Nome que não se arrasta (o meu, ou sem "Mover membros"): também não arrasta a sala.
        if (inicioArrasto.current?.closest?.('.presentes-voz')) {
          e.preventDefault();
          return;
        }
        setErroMover(null);
        e.dataTransfer.setData(tipoArrasto, String(c.id));
        e.dataTransfer.effectAllowed = 'move';
      },
      onDragOver: (e: React.DragEvent<HTMLElement>) => {
        // RN-3: só canais do mesmo tipo.
        if (!e.dataTransfer.types.includes(tipoArrasto)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        const aqui = onde(e);
        if (alvoCanal?.id !== c.id || alvoCanal.onde !== aqui) setAlvoCanal({ id: c.id, onde: aqui });
      },
      onDragLeave: (e: React.DragEvent<HTMLElement>) => {
        // Passar sobre os filhos (botão, pessoas) não é sair do item.
        if (e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget)) return;
        setAlvoCanal((a) => (a?.id === c.id ? null : a));
      },
      onDragEnd: () => setAlvoCanal(null),
      onDrop: (e: React.DragEvent<HTMLElement>) => {
        if (!e.dataTransfer.types.includes(tipoArrasto)) return;
        e.preventDefault();
        setAlvoCanal(null);
        const id = Number(e.dataTransfer.getData(tipoArrasto));
        const de = lista.findIndex((x) => x.id === id);
        if (de < 0) return;
        // Posição na lista sem o arrastado.
        let para = lista.findIndex((x) => x.id === c.id) + (onde(e) === 'antes' ? 0 : 1);
        if (de < para) para -= 1;
        if (para !== de) void moverCanal(c.tipo, id, para + 1);
      },
    };
  };
  const presentesEm = (canalId: number) =>
    voz.flatMap((estado) => {
      if (estado.canalVozId !== canalId) return [];
      const usuario = usuarios.find((u) => u.id === estado.usuarioId);
      return usuario
        ? [
            {
              usuario,
              estado,
              falando: falando.includes(usuario.id),
              transmite: transmissoes.some((t) => t.canalVozId === canalId && t.usuarioId === usuario.id),
            },
          ]
        : [];
    });

  return (
    <nav className="barra-lateral" aria-label="Canais">
      <div className="topo-barra">
        <h1 className="nome-servidor">{nomeServidor}</h1>
        {aoEsconder && (
          <button type="button" className="icone esconder-canais" aria-label="Esconder canais" title="Esconder a barra de canais (Ctrl+B)" onClick={aoEsconder}>
            <Icone nome="painelEsquerdo" />
          </button>
        )}
      </div>
      <div className="abas-barra" role="tablist" aria-label="Ver na barra">
        <button type="button" role="tab" aria-selected={aba === 'canais'} className={aba === 'canais' ? 'ativa' : undefined} onClick={() => mudarAba('canais')}>
          <Icone nome="hashtag" tamanho={15} /> Canais
          <Contador n={aba === 'canais' ? undefined : naoLidasCanais} />
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={aba === 'diretas'}
          className={aba === 'diretas' ? 'ativa' : undefined}
          onClick={() => mudarAba('diretas')}
        >
          <Icone nome="pessoas" tamanho={15} /> Amigos
          <Contador n={naoLidasDiretas + amizades.filter((a) => a.situacao === 'recebido').length} />
        </button>
      </div>
      {aba === 'canais' &&
        (['texto', 'voz'] as const).map((tipo) => (
          <section key={tipo} className="grupo-canais" aria-labelledby={`grupo-${tipo}`}>
            <div className="grupo-topo">
              <h2 id={`grupo-${tipo}`}>{TITULOS[tipo]}</h2>
              <button type="button" className="icone" aria-label={`Criar canal de ${tipo}`} title={`Criar canal de ${tipo}`} onClick={() => setCriando(tipo)}>
                +
              </button>
            </div>
            {criando === tipo && (
              <FormNome
                rotulo={`Nome do novo canal de ${tipo}`}
                textoBotao="Criar"
                aoCancelar={() => setCriando(null)}
                aoEnviar={async (nome) => {
                  const falha = await aoCriar(tipo, nome);
                  if (!falha) setCriando(null);
                  return falha;
                }}
              />
            )}
            {erroMover?.tipo === tipo && (
              <p className="erro" role="alert">
                {erroMover.texto}
              </p>
            )}
            <ul aria-label={TITULOS[tipo]}>
              {canais
                .filter((c) => c.tipo === tipo)
                .map((c, _, lista) => (
                  <li
                    key={c.id}
                    aria-label={`${tipo === 'texto' ? 'Canal de texto' : 'Sala de voz'} ${c.nome}`}
                    className={alvoCanal?.id === c.id ? `solta-${alvoCanal.onde}` : undefined}
                    {...arrastavelCanal(c, lista)}
                    onContextMenu={aoMoverCanal ? abrirMenuCanal(c, lista) : undefined}
                  >
                    {tipo === 'texto' ? (
                      <button
                        type="button"
                        className={`canal${c.id === canalAtivo ? ' ativo' : ''}`}
                        aria-current={c.id === canalAtivo ? 'page' : undefined}
                        onClick={() => aoAbrir(c.id)}
                      >
                        <span aria-hidden="true">#</span> {c.nome}
                        {silenciadas.includes(`c:${c.id}`) && <Silenciada />}
                        <Contador n={naoLidas[`c:${c.id}`]} />
                      </button>
                    ) : (
                      <ItemVoz
                        canal={c}
                        ehAdmin={ehAdmin}
                        aoRenomear={aoRenomear}
                        aoRemover={aoRemover}
                        aoEntrarVoz={aoEntrarVoz}
                        presentes={presentesEm(c.id)}
                        euId={euId}
                        pessoasVoz={pessoasVoz}
                        aoVolumePessoa={aoVolumePessoa}
                        aoSilenciarPessoa={aoSilenciarPessoa}
                        aoMenuPessoa={aoMenuPessoa}
                        aoMover={aoMover}
                        afk={afkCanalId === c.id}
                        aqui={minhaVoz === c.id}
                        servidorUrl={servidorUrl}
                      />
                    )}
                  </li>
                ))}
            </ul>
          </section>
        ))}
      {aba === 'diretas' && (
        <AbaAmigos
          dms={dms}
          usuarios={usuarios}
          dmAtiva={dmAtiva}
          naoLidas={naoLidas}
          presencas={presencas}
          atividades={atividades}
          silenciadas={silenciadas}
          servidorUrl={servidorUrl ?? ''}
          euId={euId}
          amizades={amizades}
          aoAbrirDm={aoAbrirDm}
          aoConversarCom={aoConversarCom}
          aoPedirAmizade={aoPedirAmizade}
          aoAceitarAmizade={aoAceitarAmizade}
          aoRemoverAmizade={aoRemoverAmizade}
          aoMenuPessoa={aoMenuPessoa}
        />
      )}
      {menuCanal && canalMenu && (
        <div
          ref={caixaMenuCanal}
          className="menu-adicionar menu-canal"
          role="menu"
          aria-label={`Opções de ${canalMenu.nome}`}
          style={{ left: menuCanal.x, top: menuCanal.y }}
          // Tab para fora do menu fecha (o foco já foi para outro lugar).
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setMenuCanal(null);
          }}
        >
          {posicaoMenu > 1 && (
            <button type="button" role="menuitem" autoFocus onClick={() => moverPeloMenu(posicaoMenu - 1)}>
              Mover para cima
            </button>
          )}
          {posicaoMenu < listaMenu.length && (
            <button type="button" role="menuitem" autoFocus={posicaoMenu === 1} onClick={() => moverPeloMenu(posicaoMenu + 1)}>
              Mover para baixo
            </button>
          )}
        </div>
      )}
    </nav>
  );
}

/**
 * Aba Amigos (no lugar de Diretas): pedidos recebidos e enviados, amigos com status (clicar abre a conversa) e as
 * conversas com quem não é amigo em "Outras conversas". Amizade vale em todos os servidores da instalação.
 */
function AbaAmigos({
  dms,
  usuarios,
  dmAtiva,
  naoLidas,
  presencas,
  atividades,
  silenciadas,
  servidorUrl,
  euId,
  amizades,
  aoAbrirDm,
  aoConversarCom,
  aoPedirAmizade,
  aoAceitarAmizade,
  aoRemoverAmizade,
  aoMenuPessoa,
}: {
  dms: DmDto[];
  usuarios: UsuarioDto[];
  dmAtiva: number | null;
  naoLidas: Partial<Record<string, number>>;
  presencas: Partial<Record<number, StatusVisivel>>;
  atividades: Partial<Record<number, AtividadeDto>>;
  silenciadas: string[];
  servidorUrl: string;
  euId?: number;
  amizades: AmizadeDto[];
  aoAbrirDm: (id: number) => void;
  aoConversarCom?: (usuarioId: number) => void;
  aoPedirAmizade?: (usuarioId: number) => void;
  aoAceitarAmizade?: (usuarioId: number) => void;
  aoRemoverAmizade?: (usuarioId: number) => void;
  aoMenuPessoa?: (usuarioId: number, x: number, y: number) => void;
}) {
  const [adicionando, setAdicionando] = useState(false);
  const pessoa = (id: number) => usuarios.find((u) => u.id === id);
  const situacao = new Map(amizades.map((a) => [a.usuarioId, a.situacao]));
  const amigos = amizades
    .filter((a) => a.situacao === 'amigo')
    .map((a) => pessoa(a.usuarioId))
    .filter((u): u is UsuarioDto => !!u);
  const recebidos = amizades.filter((a) => a.situacao === 'recebido');
  const enviados = amizades.filter((a) => a.situacao === 'enviado');
  const dmDe = (id: number) => dms.find((d) => d.outroId === id);
  const outras = dms.filter((d) => situacao.get(d.outroId) !== 'amigo');
  const ordem: Record<string, number> = { online: 0, naoIncomodar: 1, ausente: 2 };
  amigos.sort(
    (a, b) => (ordem[presencas[a.id] ?? 'offline'] ?? 3) - (ordem[presencas[b.id] ?? 'offline'] ?? 3) || a.nomeExibicao.localeCompare(b.nomeExibicao),
  );
  const abrirPerfil = useContext(ContextoPerfil);
  const menu = (id: number) => (e: React.MouseEvent) => {
    if (!aoMenuPessoa) return;
    e.preventDefault();
    aoMenuPessoa(id, e.clientX, e.clientY);
  };
  const linhaPessoa = (u: UsuarioDto | undefined, id: number, atividade?: AtividadeDto) => (
    <>
      {u && !abrirPerfil ? (
        <span className="avatar-com-status">
          <Avatar usuario={u} servidorUrl={servidorUrl} tamanho={24} />
          <StatusPonto status={presencas[id] ?? 'offline'} oculto />
        </span>
      ) : (
        !u && <StatusPonto status={presencas[id] ?? 'offline'} oculto />
      )}{' '}
      {atividade ? (
        // Amigo com atividade: o nome em cima e "Jogando…"/"Ouvindo…" embaixo (o texto todo no title). Fora do nome do
        // botão (que não muda a cada leitura): o leitor de tela ouve a atividade como descrição (aria-describedby).
        <span className="nome-com-atividade">
          <span className="nome-dm">{u?.nomeExibicao ?? 'conta removida'}</span>
          <span className="atividade-amigo" id={`atividade-amigo-${id}`} aria-hidden="true" title={textosAtividade(atividade).join('\n')}>
            {textosAtividade(atividade)[0]}
          </span>
        </span>
      ) : (
        <span className="nome-dm">{u?.nomeExibicao ?? 'conta removida'}</span>
      )}
    </>
  );
  /** Mini perfil (T-2): a linha inteira abre a conversa; a foto, ao lado, abre o cartão. */
  const fotoPessoa = (u: UsuarioDto | undefined, id: number) =>
    u && abrirPerfil ? (
      <button type="button" className="foto-pessoa" aria-label={`Perfil de ${u.nomeExibicao}`} onClick={(e) => abrirPerfil(id, e.currentTarget)}>
        <span className="avatar-com-status">
          <Avatar usuario={u} servidorUrl={servidorUrl} tamanho={24} />
          <StatusPonto status={presencas[id] ?? 'offline'} oculto />
        </span>
      </button>
    ) : null;

  return (
    <section className="grupo-canais grupo-dms" aria-labelledby="grupo-amigos">
      {recebidos.length > 0 && (
        <>
          <div className="grupo-topo">
            <h2>Pedidos de amizade</h2>
          </div>
          <ul className="pedidos-amizade" aria-label="Pedidos de amizade">
            {recebidos.map((a) => (
              <li key={a.usuarioId}>
                {linhaPessoa(pessoa(a.usuarioId), a.usuarioId)}
                <button
                  type="button"
                  className="icone aceitar"
                  aria-label={`Aceitar ${pessoa(a.usuarioId)?.nomeExibicao ?? ''}`}
                  title="Aceitar"
                  onClick={() => aoAceitarAmizade?.(a.usuarioId)}
                >
                  ✓
                </button>
                <button
                  type="button"
                  className="icone recusar"
                  aria-label={`Recusar ${pessoa(a.usuarioId)?.nomeExibicao ?? ''}`}
                  title="Recusar"
                  onClick={() => aoRemoverAmizade?.(a.usuarioId)}
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="grupo-topo">
        <h2 id="grupo-amigos">Amigos{amigos.length ? ` — ${amigos.length}` : ''}</h2>
        {aoPedirAmizade && (
          <button
            type="button"
            className="icone"
            aria-expanded={adicionando}
            aria-label="Adicionar amigo"
            title="Adicionar amigo"
            onClick={() => setAdicionando(!adicionando)}
          >
            <Icone nome="mais" tamanho={16} />
          </button>
        )}
      </div>
      {adicionando && aoPedirAmizade && (
        <ul className="escolher-pessoa" aria-label="Adicionar amigo">
          {usuarios.filter((u) => u.id !== euId && !situacao.has(u.id)).length === 0 && (
            <li className="suave">Todo mundo daqui já é seu amigo (ou tem pedido).</li>
          )}
          {usuarios
            .filter((u) => u.id !== euId && !situacao.has(u.id))
            .map((u) => (
              <li key={u.id}>
                <button
                  type="button"
                  className="canal"
                  onClick={() => {
                    setAdicionando(false);
                    aoPedirAmizade(u.id);
                  }}
                >
                  <Avatar usuario={u} servidorUrl={servidorUrl} tamanho={22} /> {u.nomeExibicao}
                </button>
              </li>
            ))}
        </ul>
      )}
      {amigos.length === 0 && !adicionando && <p className="suave dica-dm">Sem amigos ainda. Use o + ou clique com o botão direito em alguém.</p>}
      <ul aria-label="Amigos">
        {amigos.map((u) => {
          const dm = dmDe(u.id);
          return (
            <li key={u.id} onContextMenu={menu(u.id)} className="linha-pessoa">
              {fotoPessoa(u, u.id)}
              <button
                type="button"
                className={`canal${dm && dm.id === dmAtiva ? ' ativo' : ''}`}
                aria-current={dm && dm.id === dmAtiva ? 'page' : undefined}
                aria-describedby={atividades[u.id] ? `atividade-amigo-${u.id}` : undefined}
                onClick={() => (dm ? aoAbrirDm(dm.id) : aoConversarCom?.(u.id))}
              >
                {linhaPessoa(u, u.id, atividades[u.id])}
                {dm && silenciadas.includes(`d:${dm.id}`) && <Silenciada />}
                <Contador n={dm ? naoLidas[`d:${dm.id}`] : undefined} />
              </button>
            </li>
          );
        })}
      </ul>
      {enviados.length > 0 && (
        <p className="suave pedidos-enviados">Aguardando: {enviados.map((a) => pessoa(a.usuarioId)?.nomeExibicao ?? 'alguém').join(', ')}</p>
      )}
      <div className="grupo-topo">
        <h2>Outras conversas</h2>
      </div>
      {outras.length === 0 && <p className="suave dica-dm">Conversas com quem não é seu amigo aparecem aqui.</p>}
      <ul aria-label="Mensagens diretas">
        {outras.map((d) => (
          <li key={d.id} onContextMenu={menu(d.outroId)} className="linha-pessoa">
            {fotoPessoa(pessoa(d.outroId), d.outroId)}
            <button
              type="button"
              className={`canal${d.id === dmAtiva ? ' ativo' : ''}`}
              aria-current={d.id === dmAtiva ? 'page' : undefined}
              onClick={() => aoAbrirDm(d.id)}
            >
              {linhaPessoa(pessoa(d.outroId), d.outroId)}
              <span className="so-leitor">{presencas[d.outroId] ?? 'offline'}</span>
              {silenciadas.includes(`d:${d.id}`) && <Silenciada />}
              <Contador n={naoLidas[`d:${d.id}`]} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
