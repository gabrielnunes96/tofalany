import { useEffect, useRef } from 'react';
import type { AvisoEnvioDto } from '@tofalando/shared';

const pontos = (n: number) => `${n.toLocaleString('pt-BR')} ${n === 1 ? 'ponto' : 'pontos'}`;
const TRECHO = 140;
const trecho = (t: string) => ([...t].length > TRECHO ? `${[...t].slice(0, TRECHO).join('')}…` : t);

/** Título e texto do pop-up da decisão (RN-6). */
export function textoAvisoEnvio(a: AvisoEnvioDto): { titulo: string; texto: string } {
  if (a.tipo === 'bug') {
    if (a.situacao === 'negado') return { titulo: 'Bug não confirmado', texto: 'O administrador analisou o seu relato e não confirmou o bug. Desta vez não vieram pontos.' };
    return { titulo: 'Bug confirmado!', texto: a.pontos > 0 ? `Você ganhou ${pontos(a.pontos)}. Obrigado por avisar!` : 'Obrigado por avisar!' };
  }
  return a.situacao === 'aprovado'
    ? { titulo: 'Áudio aprovado!', texto: `"${a.texto}" já está à venda na loja.` }
    : { titulo: 'Áudio não aprovado', texto: `"${a.texto}" não vai entrar na loja.` };
}

/**
 * relatar-bugs-e-melhorias (RN-6): pop-up com a decisão do administrador, um por vez. O foco vai para a janela, não para o
 * botão: ela pode abrir no meio da digitação, e um Enter não pode fechá-la sem a pessoa ler.
 */
export function AvisoEnvio({ aviso, restantes = 0, aoFechar }: { aviso: AvisoEnvioDto; restantes?: number; aoFechar: () => void }) {
  const janela = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const antes = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    janela.current?.focus();
    return () => antes?.focus();
  }, []);
  const { titulo, texto } = textoAvisoEnvio(aviso);
  return (
    <div
      className="dialogo-fundo"
      role="presentation"
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return;
        e.stopPropagation();
        aoFechar();
      }}
    >
      <div ref={janela} tabIndex={-1} className="dialogo cartao aviso-envio" role="dialog" aria-modal="true" aria-label={titulo} data-testid="aviso-envio">
        <h2>{titulo}</h2>
        <p>{texto}</p>
        {aviso.tipo === 'bug' && <p className="suave envio-texto">Seu relato: {trecho(aviso.texto)}</p>}
        {aviso.mensagem && (
          <blockquote className="envio-mensagem">
            <strong>Mensagem do administrador</strong>
            <span className="envio-texto">{aviso.mensagem}</span>
          </blockquote>
        )}
        <div className="dialogo-acoes">
          {restantes > 0 && <span className="suave">{restantes === 1 ? 'Mais 1 resposta' : `Mais ${restantes} respostas`}</span>}
          <button type="button" onClick={aoFechar}>
            Entendi
          </button>
        </div>
      </div>
    </div>
  );
}
