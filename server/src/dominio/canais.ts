import { COMUNIDADE_PRINCIPAL, type CanalDto, type TipoCanal } from '@tofalando/shared';
import type { Banco } from '../db/banco.js';

interface LinhaCanal {
  id: number;
  tipo: TipoCanal;
  nome: string;
  posicao: number;
}

const paraDto = (c: LinhaCanal): CanalDto => ({ id: c.id, tipo: c.tipo, nome: c.nome, posicao: c.posicao });

export function listarCanais(banco: Banco, comunidadeId: number = COMUNIDADE_PRINCIPAL): CanalDto[] {
  return (banco.prepare('SELECT id, tipo, nome, posicao FROM canais WHERE comunidade_id = ? ORDER BY tipo, posicao, id').all(comunidadeId) as LinhaCanal[]).map(paraDto);
}

/** De qual servidor é o canal (undefined se não existe). */
export function comunidadeDoCanal(banco: Banco, id: number): number | undefined {
  return (banco.prepare('SELECT comunidade_id FROM canais WHERE id = ?').get(id) as { comunidade_id: number } | undefined)?.comunidade_id;
}

export function buscarCanal(banco: Banco, id: number): CanalDto | undefined {
  const c = banco.prepare('SELECT id, tipo, nome, posicao FROM canais WHERE id = ?').get(id) as LinhaCanal | undefined;
  return c && paraDto(c);
}

/** Novo canal no fim da lista do seu tipo. */
export function criarCanal(banco: Banco, tipo: TipoCanal, nome: string, criadoPor: number, agora: number = Date.now(), comunidadeId: number = COMUNIDADE_PRINCIPAL): CanalDto {
  const { proxima } = banco.prepare('SELECT COALESCE(MAX(posicao), 0) + 1 AS proxima FROM canais WHERE tipo = ? AND comunidade_id = ?').get(tipo, comunidadeId) as {
    proxima: number;
  };
  const r = banco
    .prepare('INSERT INTO canais (tipo, nome, posicao, criado_por, criado_em, comunidade_id) VALUES (?, ?, ?, ?, ?, ?)')
    .run(tipo, nome, proxima, criadoPor, agora, comunidadeId);
  return buscarCanal(banco, Number(r.lastInsertRowid))!;
}

export function renomearCanal(banco: Banco, id: number, nome: string): CanalDto | undefined {
  banco.prepare('UPDATE canais SET nome = ? WHERE id = ?').run(nome, id);
  return buscarCanal(banco, id);
}

/**
 * reordenar-canais: leva o canal para a `posicao` (1 = primeiro; além do fim vai para o fim) da lista do seu tipo no seu
 * servidor e renumera a lista em 1..n (some com os buracos de remoções antigas). Os outros mantêm a ordem entre si.
 * Devolve as posições como aparecem na lista (antes e depois) e a lista nova. Chamar dentro de uma transação.
 */
export function moverCanal(banco: Banco, id: number, posicao: number): { anterior: number; nova: number; canais: CanalDto[] } {
  const canal = banco.prepare('SELECT tipo, comunidade_id FROM canais WHERE id = ?').get(id) as { tipo: TipoCanal; comunidade_id: number } | undefined;
  if (!canal) throw new Error(`canal ${id} não existe`);
  const ids = (
    banco.prepare('SELECT id FROM canais WHERE tipo = ? AND comunidade_id = ? ORDER BY posicao, id').all(canal.tipo, canal.comunidade_id) as { id: number }[]
  ).map((c) => c.id);
  const anterior = ids.indexOf(id) + 1;
  const nova = Math.min(posicao, ids.length);
  ids.splice(anterior - 1, 1);
  ids.splice(nova - 1, 0, id);
  const atualizar = banco.prepare('UPDATE canais SET posicao = ? WHERE id = ?');
  ids.forEach((c, i) => atualizar.run(i + 1, c));
  return { anterior, nova, canais: ids.map((c) => buscarCanal(banco, c)!) };
}

/** Remove o canal; as mensagens saem junto pelo ON DELETE CASCADE (RN-8). Os arquivos de anexo entram na T11. */
export function removerCanal(banco: Banco, id: number): void {
  banco.prepare('DELETE FROM canais WHERE id = ?').run(id);
  banco.prepare('DELETE FROM leituras WHERE chave = ?').run(`c:${id}`);
}
