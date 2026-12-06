import { useEffect, useState } from 'react';
import type { ApiTofalando } from '../../preload/api';
import icone from '../assets/icone.png';
import { sairDaVozAntesDeAtualizar } from '../servicos/saida-voz';

type Estado = { versao: string; modo: 'baixando' | 'reiniciar' | 'pagina'; pedido?: boolean };

/**
 * Backlog v2, 1d: aviso de versão nova, num canto da tela (não mexe no layout).
 * Windows, AppImage e .deb: a versão já foi baixada, e "Reiniciar e atualizar" instala (no .deb o sistema pede a senha). Outros: abre a página da versão.
 * pocoes-animadas (RN-10, RN-11): o aviso aparece já enquanto baixa, só com "Depois" (que vale para esse estado: quando a
 * versão termina de baixar, o aviso de instalar aparece de novo). Estado `null`: o download falhou e o aviso some.
 */
export function AvisoAtualizacao({ atualizacao }: { atualizacao: ApiTofalando['atualizacao'] }) {
  const [estado, setEstado] = useState<Estado | null>(null);
  const [fechado, setFechado] = useState<string | null>(null);
  /** Backlog 18: ao reiniciar, o ícone gira no meio da tela até o app fechar (no Windows, uma janelinha segue depois). */
  const [instalando, setInstalando] = useState(false);

  async function reiniciar() {
    // Item 54 (RN-5): sai da voz antes; a chamada não continua escondida atrás da tela de espera.
    await sairDaVozAntesDeAtualizar();
    setInstalando(true);
    // Dá tempo de a tela de espera aparecer antes de o app fechar.
    await new Promise((r) => setTimeout(r, 600));
    await atualizacao.instalar();
  }

  useEffect(() => {
    let vivo = true;
    // Um evento que chega antes da resposta vale mais que ela (ex.: o download falhou e o estado já é null).
    let mudou = false;
    void atualizacao
      .estado()
      .then((e) => vivo && !mudou && e && setEstado(e))
      .catch(() => undefined);
    const parar = atualizacao.aoMudar((e) => {
      mudou = true;
      setEstado(e);
    });
    return () => {
      vivo = false;
      parar();
    };
  }, [atualizacao]);

  if (instalando) return <TelaAtualizando versao={estado?.versao} />;
  // Pedida pelo "Atualizar o app" (qualidade-de-vida, RF-5): quem mostra o progresso e instala é o App.
  if (!estado || estado.pedido || fechado === `${estado.versao}:${estado.modo}`) return null;
  return (
    <aside className="aviso-atualizacao" role="status" aria-label="Versão nova">
      <p>
        <strong>ToFalany {estado.versao}</strong>{' '}
        {estado.modo === 'baixando' ? 'está baixando…' : estado.modo === 'reiniciar' ? 'está pronto para instalar.' : 'está disponível.'}
      </p>
      <div>
        {estado.modo === 'baixando' ? null : estado.modo === 'reiniciar' ? (
          <button type="button" onClick={() => void reiniciar()}>
            Reiniciar e atualizar
          </button>
        ) : (
          <button type="button" onClick={() => void atualizacao.abrirPagina()}>
            Baixar a versão nova
          </button>
        )}
        <button type="button" className="secundario" onClick={() => setFechado(`${estado.versao}:${estado.modo}`)}>
          Depois
        </button>
      </div>
    </aside>
  );
}

/** Backlog 18: ao reiniciar para atualizar, o ícone gira no meio da tela até o app fechar. */
export function TelaAtualizando({ versao }: { versao?: string }) {
  return (
    <div className="tela-atualizando" role="status" aria-live="assertive">
      <img src={icone} alt="" className="tela-atualizando-icone" />
      <p>Atualizando o ToFalany{versao ? ` para a versão ${versao}` : ''}…</p>
      <p className="suave">Ele abre de novo sozinho em alguns segundos.</p>
    </div>
  );
}
