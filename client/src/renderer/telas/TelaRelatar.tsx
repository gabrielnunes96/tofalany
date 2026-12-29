import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ENVIO_TEXTO_MAX, validarTextoEnvio, type MeusEnviosDto } from '@tofalando/shared';
import type { ClienteApi } from '../servicos/api';
import { NOME_SITUACAO, NOME_TIPO } from '../componentes/situacaoEnvio';

interface Props {
  api: Required<Pick<ClienteApi, 'meusEnvios' | 'enviarRelato'>>;
  versaoApp: string;
  sistema: string;
  /** Muda quando chega ou se fecha uma decisão: recarrega a lista. */
  atualizacao?: number;
  aoVoltar: () => void;
}

const formatoData = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const pontos = (n: number) => `${n.toLocaleString('pt-BR')} ${n === 1 ? 'ponto' : 'pontos'}`;

/** relatar-bugs-e-melhorias (RF-1, RF-2): relata um bug ou sugere uma melhoria e mostra o que a pessoa já mandou. */
export function TelaRelatar({ api, versaoApp, sistema, atualizacao = 0, aoVoltar }: Props) {
  const [dados, setDados] = useState<MeusEnviosDto | null>(null);
  const [tipo, setTipo] = useState<'bug' | 'melhoria'>('bug');
  const [texto, setTexto] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const recarregar = useCallback(() => api.meusEnvios().then(setDados), [api]);
  useEffect(() => {
    recarregar().catch((e: unknown) => setErro(e instanceof Error ? e.message : 'Não foi possível carregar os seus envios.'));
  }, [recarregar, atualizacao]);

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    setAviso(null);
    const t = validarTextoEnvio(texto);
    if (!t.ok) return setErro(t.erro);
    setErro(null);
    setEnviando(true);
    try {
      const novo = await api.enviarRelato({ tipo, texto: t.valor, versaoApp, sistema });
      setTexto('');
      setAviso(
        novo.tipo === 'bug'
          ? 'Bug enviado. Quando o administrador responder, você recebe um aviso.'
          : novo.pontos > 0
            ? `Sugestão enviada. Você ganhou ${pontos(novo.pontos)}!`
            : 'Sugestão enviada. Obrigado!',
      );
      await recarregar().catch(() => undefined);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível enviar.');
    } finally {
      setEnviando(false);
    }
  }

  // Os áudios sugeridos aparecem na loja.
  const envios = dados?.envios.filter((e) => e.tipo !== 'audio') ?? [];
  const restamMelhorias = dados ? Math.max(0, dados.limites.melhoriasDia - dados.melhoriasHoje) : null;
  const bugsAbertos = envios.filter((e) => e.tipo === 'bug' && e.situacao === 'pendente').length;
  const bloqueio =
    !dados
      ? null
      : tipo === 'melhoria' && restamMelhorias === 0
        ? 'Você já mandou todas as melhorias de hoje. Amanhã tem mais.'
        : tipo === 'bug' && bugsAbertos >= dados.limites.bugsEmAnalise
          ? `Você já tem ${dados.limites.bugsEmAnalise} em análise. Dá para mandar outro depois da resposta de um deles.`
          : null;

  return (
    <section className="painel tela-relatar" aria-labelledby="titulo-relatar">
      <div className="painel-topo">
        <h1 id="titulo-relatar" tabIndex={-1}>
          Relatar bug ou sugerir melhoria
        </h1>
        <button type="button" className="secundario" onClick={aoVoltar}>
          Voltar
        </button>
      </div>
      <form className="perfil-form form-relato" onSubmit={(e) => void enviar(e)} noValidate>
        <fieldset className="opcoes">
          <legend>O que você quer mandar?</legend>
          <label>
            <input type="radio" name="tipo-envio" checked={tipo === 'bug'} onChange={() => setTipo('bug')} />
            Bug: algo não funciona como deveria
          </label>
          <label>
            <input type="radio" name="tipo-envio" checked={tipo === 'melhoria'} onChange={() => setTipo('melhoria')} />
            Melhoria: uma ideia para o app
          </label>
        </fieldset>
        {dados && (
          <p className="suave">
            {tipo === 'bug'
              ? `Se o administrador confirmar o bug, você ganha ${pontos(dados.recompensas.bug)}.`
              : `Cada sugestão vale ${pontos(dados.recompensas.melhoria)} na hora. ${restamMelhorias === 1 ? 'Resta 1' : `Restam ${restamMelhorias}`} hoje.`}
          </p>
        )}
        <label htmlFor="relato-texto">{tipo === 'bug' ? 'O que aconteceu e como repetir?' : 'Qual é a sua ideia?'}</label>
        <textarea id="relato-texto" rows={6} maxLength={ENVIO_TEXTO_MAX} value={texto} onChange={(e) => setTexto(e.target.value)} />
        <p className="suave">
          Vão junto a versão do app ({versaoApp}) e o seu sistema ({sistema}).
        </p>
        {erro && (
          <p className="erro" role="alert">
            {erro}
          </p>
        )}
        {bloqueio && <p className="aviso">{bloqueio}</p>}
        {aviso && (
          <p className="aviso-ok" role="status">
            {aviso}
          </p>
        )}
        <button type="submit" disabled={enviando || bloqueio !== null}>
          {enviando ? 'Enviando…' : tipo === 'bug' ? 'Enviar bug' : 'Enviar sugestão'}
        </button>
      </form>

      <h2>O que você já mandou</h2>
      {dados === null ? (
        !erro && <p className="suave">Carregando…</p>
      ) : envios.length === 0 ? (
        <p className="suave">Nada por aqui ainda.</p>
      ) : (
        <ul className="lista-envios" aria-label="Meus envios">
          {envios.map((e) => (
            <li key={e.id}>
              <p className="envio-topo">
                <strong>{NOME_TIPO[e.tipo]}</strong>
                <span className={`selo envio-${e.situacao}`}>{NOME_SITUACAO[e.tipo][e.situacao]}</span>
                {e.pontos > 0 && <span className="envio-pontos">+{pontos(e.pontos)}</span>}
                <time className="suave">{formatoData.format(e.em)}</time>
              </p>
              <p className="envio-texto">{e.texto}</p>
              {e.mensagem && (
                <blockquote className="envio-mensagem">
                  <strong>Mensagem do administrador</strong>
                  <span className="envio-texto">{e.mensagem}</span>
                </blockquote>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
