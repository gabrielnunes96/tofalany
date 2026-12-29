import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { NOME_SOM_MAX, SOM_MAX_BYTES, validarNomeSom, type MeusEnviosDto } from '@tofalando/shared';
import type { ClienteApi } from '../servicos/api';
import { NOME_SITUACAO } from './situacaoEnvio';

const ACEITOS = '.mp3,.ogg,.wav,audio/mpeg,audio/ogg,audio/wav';

interface Props {
  api: Required<Pick<ClienteApi, 'meusEnvios' | 'sugerirAudio'>>;
  servidorUrl: string;
  /** Muda quando chega ou se fecha uma decisão: recarrega a situação dos áudios. */
  atualizacao?: number;
}

/** relatar-bugs-e-melhorias (RF-8): sugere um áudio para a loja e mostra a situação dos que a pessoa já mandou. */
export function SugerirAudio({ api, servidorUrl, atualizacao = 0 }: Props) {
  const [dados, setDados] = useState<MeusEnviosDto | null>(null);
  const [nome, setNome] = useState('');
  const [arquivo, setArquivo] = useState<File | undefined>();
  const [formulario, setFormulario] = useState(0);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const recarregar = useCallback(() => api.meusEnvios().then(setDados), [api]);
  useEffect(() => {
    recarregar().catch((e: unknown) => setErro(e instanceof Error ? e.message : 'Não foi possível carregar os seus áudios.'));
  }, [recarregar, atualizacao]);

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    setAviso(null);
    const n = validarNomeSom(nome);
    if (!n.ok) return setErro(n.erro);
    if (!arquivo) return setErro('Escolha um arquivo de áudio.');
    if (arquivo.size > SOM_MAX_BYTES) return setErro('O arquivo passa de 2 MB.');
    setErro(null);
    setEnviando(true);
    try {
      const novo = await api.sugerirAudio(n.valor, arquivo, arquivo.name);
      setNome('');
      setArquivo(undefined);
      setFormulario((f) => f + 1);
      setAviso(`"${novo.texto}" foi enviado. O administrador vai ouvir e decidir.`);
      await recarregar().catch(() => undefined);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível enviar o áudio.');
    } finally {
      setEnviando(false);
    }
  }

  const audios = dados?.envios.filter((e) => e.tipo === 'audio') ?? [];
  const cheio = !!dados && audios.filter((a) => a.situacao === 'pendente').length >= dados.limites.audiosPendentes;
  return (
    <section className="sugerir-audio" aria-labelledby="titulo-sugerir-audio">
      <h3 id="titulo-sugerir-audio">Sugerir um áudio</h3>
      <p className="suave">
        MP3, OGG ou WAV de até 10 segundos e 2 MB. O administrador ouve, aprova e escolhe a raridade; aprovado, o áudio entra à venda para todos, inclusive para você.
      </p>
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
      {audios.length > 0 && (
        <ul className="lista-admin" aria-label="Áudios que você sugeriu">
          {audios.map((a) => (
            <li key={a.id} aria-label={a.texto}>
              <span className="nome">
                {a.texto} <span className={`selo envio-${a.situacao}`}>{NOME_SITUACAO.audio[a.situacao]}</span>
                {a.mensagem && <span className="suave envio-texto"> {a.mensagem}</span>}
              </span>
              {a.url && <audio controls preload="none" src={`${servidorUrl}${a.url}`} aria-label={`Ouvir ${a.texto}`} />}
            </li>
          ))}
        </ul>
      )}
      {cheio ? (
        <p className="suave">Você já tem {dados.limites.audiosPendentes === 1 ? '1 áudio' : `${dados.limites.audiosPendentes} áudios`} esperando resposta. Dá para mandar outro depois dela.</p>
      ) : (
        <form key={formulario} className="perfil-form" onSubmit={(e) => void enviar(e)} noValidate>
          <p className="suave">Envie só áudios que o grupo pode usar: de domínio público, CC0 ou com licença que permita usar e compartilhar.</p>
          <label htmlFor="sugerir-nome">Nome do áudio</label>
          <input id="sugerir-nome" value={nome} maxLength={NOME_SOM_MAX} onChange={(e) => setNome(e.target.value)} />
          <label htmlFor="sugerir-arquivo">Arquivo de áudio</label>
          <input id="sugerir-arquivo" type="file" accept={ACEITOS} onChange={(e) => setArquivo(e.target.files?.[0])} />
          <button type="submit" disabled={enviando}>
            {enviando ? 'Enviando…' : 'Sugerir áudio'}
          </button>
        </form>
      )}
    </section>
  );
}
