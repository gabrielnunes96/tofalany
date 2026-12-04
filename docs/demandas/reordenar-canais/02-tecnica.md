# Reordenar canais — Especificação técnica

> Demanda: `reordenar-canais` · Base: funcional v1 · 04/12/2026 · Situação: **aprovada em 04/12/2026**

## 1. Visão da solução
Um evento novo de Socket.IO, `canal:mover`, no mesmo padrão de `canal:renomear`/`canal:remover`. O servidor confere a
permissão, recalcula a ordem da lista do tipo dentro de uma transação (renumerando 1..n), audita e manda a lista inteira
do tipo para a sala do servidor (`canal:reordenados`). O app aplica a lista de uma vez na loja; a barra ganha arrastar e
um menu de contexto do canal. Sem tabela nova nem migração.

```text
BarraLateral (arrastar / menu "Mover para cima|baixo")
  -> TelaPrincipal.moverCanal(id, posicao) -> conexao.pedir('canal:mover', { id, posicao })      (ack 10 s)
  -> server realtime/canais.ts 'canal:mover' -> transação:
       temPermissao('gerenciar_canais') -> canalDaqui(id) -> dominio/canais.moverCanal -> registrarAuditoria('canal_movido')
  -> io.to(salaComunidade).emit('canal:reordenados', { tipo, canais })
  -> app: servicos/tempo-real.ts -> TelaPrincipal (ouvinte) -> loja.aplicarOrdemCanais(tipo, canais) -> BarraLateral
```

## 2. Componentes afetados
| Repositório / projeto | Stack | O que muda | Arquivos-chave (existentes) |
| --- | --- | --- | --- |
| shared | TS | Eventos `canal:mover` / `canal:reordenados`, `recursos.reordenarCanais`, tipo de auditoria `canal_movido` | `shared/src/protocolo.ts:523` (CanalDto), `:805` (recursos), `:826-828` e `:883-886` (eventos); `shared/src/auditoria.ts:22-24`, `:79-81` |
| server | node | `moverCanal` no domínio; handler `canal:mover`; flag no `ola` | `server/src/dominio/canais.ts:13-47`; `server/src/realtime/canais.ts:29-100`; `server/src/realtime/tempo-real.ts:414` |
| client — loja | front | Ação `aplicarOrdemCanais(tipo, canais)` | `client/src/renderer/estado/loja.ts:209-210` (ordenarCanais), `:322-334` |
| client — eventos | front | Ouvinte `aoCanaisReordenados` | `client/src/renderer/servicos/tempo-real.ts:45-46`, `:191-193` |
| client — tela | front | `moverCanal` com `pedir`; prop nova para a barra (só com permissão e recurso) | `client/src/renderer/telas/TelaPrincipal.tsx:1182-1190`, `:1509`, `:1617-1712`, `:2205-2240` |
| client — barra | front | Canal arrastável (texto e voz), marca de queda, menu de contexto do canal | `client/src/renderer/componentes/BarraLateral.tsx:174-184`, `:253`, `:255-349`, `:440-500`; padrão de menu em `ColunaServidores.tsx:114-145`, `:339`, `:422-427` |
| client — auditoria | front | Texto "moveu #canal da posição 2 para a 3" | `client/src/renderer/telas/auditoria-texto.ts:9-18` |

## 3. Contratos
| Contrato | Antes | Depois | Compatibilidade |
| --- | --- | --- | --- |
| `canal:mover` (cliente → servidor, com ack) | — | `{ id: number; posicao: number }` — `posicao` é a posição desejada (1 = primeiro) na lista do tipo. Ack: `CanalDto[]` da lista do tipo, já renumerada. Erros: 400 dados inválidos, 403 sem permissão, 404 canal não encontrado (inclui canal de outro servidor). | Novo. Só enviado quando `recursos.reordenarCanais` (servidor antigo nunca recebe). |
| `canal:reordenados` (servidor → sala do servidor) | — | `{ tipo: TipoCanal; canais: CanalDto[] }` — a lista inteira do tipo, posições 1..n | Novo. App antigo ignora; vê a ordem nova ao reabrir (já ordena por `posicao`). |
| `OlaPayload.recursos` | `{ fixar, busca, push, chamar, chamadoV2 }` | + `reordenarCanais: true` | Campo opcional; app novo com servidor antigo esconde arrastar e menu. |
| `TIPOS_AUDITORIA` / `ROTULOS_AUDITORIA` | sem movimento | + `canal_movido` / "moveu o canal" | Tela de auditoria lista sozinha os tipos. |
| `detalhes` da auditoria `canal_movido` | — | `{ tipoCanal, posicaoAnterior, posicaoNova }` (posições como aparecem na lista, 1..n) | Só leitura na tela. |
| `CanalDto.posicao` | inteiro com possíveis buracos (1, 3…) | depois de um movimento, 1..n no tipo | Formato igual; ninguém depende do valor absoluto, só da ordem. |

## 4. Dados
- Tabela `canais` sem mudança de esquema. Índice existente `canais_comunidade(comunidade_id, tipo, posicao)` cobre a leitura da lista do tipo.
- `moverCanal`: lê `id` dos canais do tipo e servidor em `ORDER BY posicao, id`, tira o canal, insere na posição pedida
  (limitada a 1..n), e faz `UPDATE canais SET posicao = ? WHERE id = ?` para cada um (dezenas de linhas, na transação).
- Sem migração: buracos de remoções antigas somem no primeiro movimento; canal novo continua `MAX(posicao)+1` (RN-5).
- Rollback: reverter o código; posições renumeradas continuam válidas para a versão anterior.

## 5. Integrações externas
Não se aplica: nada de LiveKit ou serviço externo; voz e AFK referenciam canais por id (`afk_canal_id`), não por posição.

## 6. Segurança
- Autorização no servidor: `temPermissao(banco, usuarioId, 'gerenciar_canais', comunidadeId)` dentro da transação (dono e
  administradores passam). Canal de outro servidor via `canalDaqui` → 404 (CA-6).
- Entrada validada: `id` e `posicao` inteiros positivos (`lerId` e validação equivalente); posição maior que n vira n.
- Sem dado pessoal novo; auditoria registra quem moveu.

## 7. Observabilidade
Auditoria `canal_movido` (tela de auditoria). Erros do handler passam pelo `registrarErro` do `comAck`, como os demais.

## 8. Estratégia de testes
| Critério de aceite | Teste unitário | Teste de contrato/integração | Validação no ambiente |
| --- | --- | --- | --- |
| CA-1 (arrastar AFK para o fim) | `BarraLateral` (arrastar canal → `aoMoverCanal(id, 3)`) em `componentes.test.tsx` | `server/test/canais.test.ts`: Sala 1, AFK, Sala 2 → mover AFK p/ 3 → ordem e AFK continua `afk` no `ola` | e2e `client/e2e/canais.spec.ts`: dono arrasta e vê a ordem |
| CA-2 (todos veem, persiste) | `loja.aplicarOrdemCanais` em `loja.test.ts` | `canais.test.ts`: ana recebe `canal:reordenados`; `ola` novo traz a ordem | e2e: segundo app vê a ordem sem recarregar |
| CA-3 (menu cima/baixo, limites) | `BarraLateral`: menu do canal do meio; primeiro sem "para cima", último sem "para baixo" | — | e2e: "Mover para cima" pelo menu |
| CA-4 (sem permissão) | `BarraLateral` sem `aoMoverCanal`: não arrastável, sem opções | `canais.test.ts`: ana sem permissão → 403 e ordem igual | — |
| CA-5 (cargo com permissão) | — | `canais.test.ts`: ana com cargo "Gerenciar canais" move | — |
| CA-6 (outro tipo/servidor) | — | `canais.test.ts`/`comunidades.test.ts`: canal de outro servidor → 404; posição inválida → 400; posição > n → fim do tipo | — |
| CA-7 (voz continua; arrastar pessoa) | `mover.test.tsx`: arrastar pessoa dentro de sala arrastável continua chamando `aoMover` da pessoa, não do canal | `canais.test.ts`: estado de voz inalterado após mover | — |
| CA-8 (canal novo no fim) | — | `canais.test.ts`: mover e depois criar → novo no fim | — |
| CA-9 (auditoria 2 → 3) | `auditoria-texto.test.ts`: texto "da posição 2 para a 3" | `canais.test.ts`: `listarAuditoria` tem `canal_movido` com 2 e 3 | — |

Validação do perfil: `npm run build && npm test && npm run lint && npm run test:e2e`.

## 9. Riscos e decisões
| # | Risco / decisão | Opções | Escolha e motivo |
| --- | --- | --- | --- |
| D-1 | Forma do pedido | índice de destino; "antes do canal X"; trocar com o vizinho | Posição de destino (1..n) com recálculo no servidor: serve ao arrastar e ao menu (posição ± 1) e é imune a lista desatualizada no app. |
| D-2 | Forma do aviso | só os canais que mudaram; lista inteira do tipo | Lista inteira do tipo: pequena e deixa o app sem lógica de merge. |
| D-3 | Normalizar posições | migração agora; renumerar ao mover | Renumerar ao mover: sem migração, mesmo resultado visível. |
| R-1 | Arrastar canal conflitar com arrastar pessoa (a pessoa está dentro do item da sala) | alça própria; conferir alvo e tipo de dado | `onDragStart` do canal só age se `e.target === e.currentTarget`; tipo de dado próprio (`application/x-tofalany-canal`); alvos de canal aceitam só esse tipo e alvos de pessoa só o dela. Coberto por teste (CA-7). |
| R-2 | Auditoria com posição bruta (com buracos) | posição do banco; posição na lista | Posição na lista (rank), para bater com o que a pessoa vê (CA-9). |
| R-3 | Dois movimentos ao mesmo tempo | trava; último vence | Último vence: handlers síncronos (better-sqlite3) serializam; cada um recalcula a partir do estado atual. |
| R-4 | App novo + servidor antigo | mostrar e falhar; esconder | Esconder pela flag `recursos.reordenarCanais` (sem ela o `pedir` esperaria 10 s e diria "sem conexão"). |

## 10. Implantação e rollback
Ordem: servidor (com shared) primeiro, depois o app — a flag só aparece com servidor novo. Sem migração nem feature flag
além de `recursos`. Rollback: versão anterior do servidor; o app novo esconde as opções sozinho.

## 11. CI/CD
Sem CI no perfil (`ci: nenhum`); imagens do `deploy/` sem mudança de configuração.
