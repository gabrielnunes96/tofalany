import { useCallback, useEffect, useRef, useState } from 'react';
import { ENVIO_MENSAGEM_MAX, NOMES_RARIDADE, RARIDADES_AUDIO, validarMensagemEnvio, type EnvioAdminDto, type RaridadeAudio } from '@tofalando/shared';
import type { ClienteApi } from '../servicos/api';
import { NOME_SITUACAO, NOME_TIPO } from '../componentes/situacaoEnvio';

interface Props {
  /** Sempre a API do servidor principal (as rotas exigem o administrador da instalação). */
  api: Required<Pick<ClienteApi, 'enviosAdmin' | 'decidirEnvio'>>;
  servidorUrl: string;
  /** Total de pendentes do servidor: quando muda, a lista recarrega. */
  pendentes: number;
  aoVoltar: () => void;
}

const PAGINA = 50;
const formatoData = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

/** relatar-bugs-e-melhorias (RF-3, RF-9): o administrador da instalação lê os envios e decide os bugs e os áudios. */
export function TelaEnvios({ api, servidorUrl, pendentes, aoVoltar }: Props) {
  const [envios, setEnvios] = useState<EnvioAdminDto[] | null>(null);
  const [temMais, setTemMais] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  /** Só a resposta do último pedido vale (a lista recarrega a cada envio novo). */
  const pedido = useRef(0);

  const recarregar = useCallback(async () => {
    const n = ++pedido.current;
    const lista = await api.enviosAdmin();
    if (n !== pedido.current) return;
    setEnvios(lista);
    setTemMais(lista.filter((e) => e.situacao !== 'pendente').length >= PAGINA);
  }, [api]);
  useEffect(() => {
    recarregar().catch((e: unknown) => setErro(e instanceof Error ? e.message : 'Não foi possível carregar os envios.'));
  }, [recarregar, pendentes]);

  async function decidir(e: EnvioAdminDto, decisao: 'aprovar' | 'negar', mensagem: string, raridade?: RaridadeAudio) {
    const m = validarMensagemEnvio(mensagem);
    if (!m.ok) return setErro(m.erro);
    setErro(null);
    setAviso(null);
    setOcupado(true);
    try {
      const r = await api.decidirEnvio(e.id, { decisao, ...(m.valor ? { mensagem: m.valor } : {}), ...(raridade ? { raridade } : {}) });
      setAviso(
        r.tipo === 'audio'
          ? r.situacao === 'aprovado'
            ? `"${r.texto}" está na loja. ${r.autor.nome} vai receber o aviso.`
            : `"${r.texto}" foi negado. ${r.autor.nome} vai receber o aviso.`
          : r.situacao === 'aprovado'
            ? `Bug confirmado: ${r.autor.nome} ganhou ${r.pontos.toLocaleString('pt-BR')} ${r.pontos === 1 ? 'ponto' : 'pontos'}.`
            : `Bug negado. ${r.autor.nome} vai receber o aviso.`,
      );
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível concluir.');
    } finally {
      // Também no erro: outro administrador pode ter decidido antes.
      await recarregar().catch(() => undefined);
      setOcupado(false);
    }
  }

  async function verMais() {
    const ultimo = envios?.at(-1);
    if (!ultimo) return;
    const n = pedido.current;
    setOcupado(true);
    try {
      const mais = await api.enviosAdmin(ultimo.id);
      if (n !== pedido.current) return;
      setEnvios((atual) => [...(atual ?? []), ...mais]);
      setTemMais(mais.length >= PAGINA);
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível carregar mais.');
    } finally {
      setOcupado(false);
    }
  }

  const abertos = envios?.filter((e) => e.situacao === 'pendente') ?? [];
  const outros = envios?.filter((e) => e.situacao !== 'pendente') ?? [];
  return (
    <section className="painel" aria-labelledby="titulo-envios">
      <div className="painel-topo">
        <h1 id="titulo-envios" tabIndex={-1}>
          Bugs e sugestões
        </h1>
        <button type="button" className="secundario" onClick={aoVoltar}>
          Voltar
        </button>
      </div>
      <p className="suave">Confirme ou negue os bugs e os áudios. A decisão não pode ser desfeita, e quem mandou recebe um aviso com a sua mensagem.</p>
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
      {aviso && (
        <p className="aviso-ok" role="status">
          {aviso}
        </p>
      )}
      {envios === null ? (
        !erro && <p className="suave">Carregando…</p>
      ) : (
        <>
          <h2>Esperando decisão</h2>
          {abertos.length === 0 ? (
            <p className="suave">Nada pendente.</p>
          ) : (
            <ul className="lista-envios" aria-label="Esperando decisão">
              {abertos.map((e) => (
                <li key={e.id}>
                  <Cabecalho envio={e} />
                  <p className="envio-texto">{e.texto}</p>
                  <Decisao envio={e} servidorUrl={servidorUrl} ocupado={ocupado} aoDecidir={(d, m, r) => void decidir(e, d, m, r)} />
                </li>
              ))}
            </ul>
          )}
          <h2>Melhorias e decididos</h2>
          {outros.length === 0 ? (
            <p className="suave">Nada por aqui ainda.</p>
          ) : (
            <ul className="lista-envios" aria-label="Melhorias e decididos">
              {outros.map((e) => (
                <li key={e.id}>
                  <Cabecalho envio={e} />
                  <p className="envio-texto">{e.texto}</p>
                  {e.mensagem && (
                    <blockquote className="envio-mensagem">
                      <strong>Sua mensagem</strong>
                      <span className="envio-texto">{e.mensagem}</span>
                    </blockquote>
                  )}
                </li>
              ))}
            </ul>
          )}
          {temMais && (
            <button type="button" className="secundario" disabled={ocupado} onClick={() => void verMais()}>
              Ver mais
            </button>
          )}
        </>
      )}
    </section>
  );
}

function Cabecalho({ envio: e }: { envio: EnvioAdminDto }) {
  const ambiente = [e.versaoApp && `app ${e.versaoApp}`, e.sistema].filter(Boolean).join(' · ');
  return (
    <p className="envio-topo">
      <strong>
        {NOME_TIPO[e.tipo]} de {e.autor.nome}
      </strong>
      <span className={`selo envio-${e.situacao}`}>{NOME_SITUACAO[e.tipo][e.situacao]}</span>
      {ambiente && <span className="suave">{ambiente}</span>}
      <time className="suave">{formatoData.format(e.em)}</time>
    </p>
  );
}

/** Mensagem opcional, raridade (só áudio) e os dois botões. Aprovar áudio exige escolher a raridade (RN-12). */
function Decisao({ envio: e, servidorUrl, ocupado, aoDecidir }: { envio: EnvioAdminDto; servidorUrl: string; ocupado: boolean; aoDecidir: (d: 'aprovar' | 'negar', mensagem: string, raridade?: RaridadeAudio) => void }) {
  const [mensagem, setMensagem] = useState('');
  const [raridade, setRaridade] = useState<RaridadeAudio | ''>('');
  const audio = e.tipo === 'audio';
  return (
    <div className="envio-decisao">
      {audio && e.url && <audio controls preload="none" src={`${servidorUrl}${e.url}`} aria-label={`Ouvir ${e.texto}`} />}
      <label htmlFor={`envio-mensagem-${e.id}`}>Mensagem para {e.autor.nome} (opcional)</label>
      <textarea id={`envio-mensagem-${e.id}`} rows={2} maxLength={ENVIO_MENSAGEM_MAX} value={mensagem} onChange={(x) => setMensagem(x.target.value)} />
      <div className="linha-botoes">
        {audio && (
          <>
            <label className="so-leitor" htmlFor={`envio-raridade-${e.id}`}>
              Raridade de {e.texto}
            </label>
            <select id={`envio-raridade-${e.id}`} value={raridade} disabled={ocupado} onChange={(x) => setRaridade(x.target.value as RaridadeAudio | '')}>
              <option value="">Escolha a raridade</option>
              {RARIDADES_AUDIO.map((r) => (
                <option key={r} value={r}>
                  {NOMES_RARIDADE[r]}
                </option>
              ))}
            </select>
          </>
        )}
        <button type="button" disabled={ocupado || (audio && raridade === '')} onClick={() => aoDecidir('aprovar', mensagem, raridade || undefined)}>
          {audio ? 'Aprovar' : 'Confirmar bug'}
        </button>
        <button type="button" className="secundario" disabled={ocupado} onClick={() => aoDecidir('negar', mensagem)}>
          Negar
        </button>
      </div>
    </div>
  );
}
