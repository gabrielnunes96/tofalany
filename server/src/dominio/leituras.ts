import type { Destino } from '@tofalando/shared';
import type { Banco } from '../db/banco.js';
import { listarCanais } from './canais.js';
import { listarDmsNaComunidade } from './dms.js';

export const chaveDoDestino = (d: Destino): string => ('canalId' in d ? `c:${d.canalId}` : `d:${d.dmId}`);

/**
 * Só avança: ler uma mensagem antiga (outro computador atrasado) não "desle" as mais novas.
 * E nunca passa da última mensagem que existe na conversa (um id inventado não marca mensagens futuras como lidas).
 * Devolve até onde ficou lido, ou undefined se a conversa não tem mensagens.
 */
export function marcarLido(banco: Banco, usuarioId: number, destino: Destino, ultimaMensagemId: number): number | undefined {
  const chave = chaveDoDestino(destino);
  const [coluna, id] = 'canalId' in destino ? ['canal_id', destino.canalId] : ['dm_id', destino.dmId];
  const maior = (banco.prepare(`SELECT MAX(id) AS m FROM mensagens WHERE ${coluna} = ?`).get(id) as { m: number | null }).m;
  if (maior === null) return undefined;
  ultimaMensagemId = Math.min(ultimaMensagemId, maior);
  banco
    .prepare(
      `INSERT INTO leituras (usuario_id, chave, ultima_mensagem_id) VALUES (?, ?, ?)
       ON CONFLICT(usuario_id, chave) DO UPDATE SET ultima_mensagem_id = MAX(ultima_mensagem_id, excluded.ultima_mensagem_id)`,
    )
    .run(usuarioId, chave, ultimaMensagemId);
  return (banco.prepare('SELECT ultima_mensagem_id AS u FROM leituras WHERE usuario_id = ? AND chave = ?').get(usuarioId, chave) as { u: number }).u;
}

/**
 * Não lidas de cada conversa da pessoa (canais de texto e as DMs dela): mensagens de outras pessoas
 * depois da última lida. Linhas de sistema ("fulano fixou") não contam. Só as conversas com pelo menos uma.
 */
export function contarNaoLidas(banco: Banco, usuarioId: number): Record<string, number> {
  const linhas = banco
    .prepare(
      `SELECT 'c:' || c.id AS chave,
              (SELECT COUNT(*) FROM mensagens m WHERE m.canal_id = c.id AND m.autor_id <> ? AND m.tipo = 'normal'
                 AND m.id > COALESCE((SELECT l.ultima_mensagem_id FROM leituras l WHERE l.usuario_id = ? AND l.chave = 'c:' || c.id), 0)) AS n
         FROM canais c WHERE c.tipo = 'texto'
       UNION ALL
       SELECT 'd:' || d.id,
              (SELECT COUNT(*) FROM mensagens m WHERE m.dm_id = d.id AND m.autor_id <> ? AND m.tipo = 'normal'
                 AND m.id > COALESCE((SELECT l.ultima_mensagem_id FROM leituras l WHERE l.usuario_id = ? AND l.chave = 'd:' || d.id), 0))
         FROM dms d WHERE d.usuario_a = ? OR d.usuario_b = ?`,
    )
    .all(usuarioId, usuarioId, usuarioId, usuarioId, usuarioId, usuarioId) as { chave: string; n: number }[];
  return Object.fromEntries(linhas.filter((l) => l.n > 0).map((l) => [l.chave, l.n]));
}

/**
 * Não lidas de um servidor: só os canais dele e as DMs que aparecem nele (o mesmo que o retrato `ola` mostra).
 * Sem esse filtro, cada servidor da instalação respondia o total de todos, e o número ia para o ícone errado.
 * Quem já tem a lista de canais e DMs do servidor (o `ola`) passa as duas para não consultar de novo.
 */
export function naoLidasDaComunidade(
  banco: Banco,
  usuarioId: number,
  comunidadeId: number,
  daqui: { canais: readonly { id: number }[]; dms: readonly { id: number }[] } = {
    canais: listarCanais(banco, comunidadeId),
    dms: listarDmsNaComunidade(banco, usuarioId, comunidadeId),
  },
): Record<string, number> {
  const chaves = new Set([...daqui.canais.map((c) => `c:${c.id}`), ...daqui.dms.map((d) => `d:${d.id}`)]);
  return Object.fromEntries(Object.entries(contarNaoLidas(banco, usuarioId)).filter(([k]) => chaves.has(k)));
}
