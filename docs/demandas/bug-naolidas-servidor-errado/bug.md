# Bug: número de não lidas aparece no servidor errado

> Slug: `bug-naolidas-servidor-errado` · Aberto em 04/12/2026 · Situação: **corrigido (commit pendente)**

## Sintoma
Com vários servidores na coluna da esquerda, alguém manda mensagens num canal de texto e o número (ex.: 3) aparece sempre
no ícone do servidor mais acima, nunca no servidor onde as mensagens foram enviadas.
Esperado: o número no ícone do servidor da mensagem. Obtido: o mesmo total em servidores que não têm nada novo.

## Reprodução
Dois servidores (comunidades) na mesma instalação; a pessoa membro dos dois; mensagens no `#geral` do segundo.
`GET /api/nao-lidas` no endereço do principal respondia `{ total: 3 }` (deveria ser 0).

## Investigação
| Hipótese | Teste feito | Resultado |
| --- | --- | --- |
| A consulta por servidor não filtra pela comunidade do endereço | Leitura de `server/src/routes/auth.ts` e `leituras.ts`; teste em `comunidades.test.ts` | confirmada |
| O app mistura os resultados entre servidores | Leitura de `naolidas-servidores.ts` / `ColunaServidores.tsx`: guarda por URL | derrubada |

## Causa raiz
`server/src/routes/auth.ts:122` — `/api/nao-lidas` somava `contarNaoLidas` (todos os canais de texto de todas as
comunidades da instalação + todas as DMs), ignorando `req.comunidadeId`. Como o app consulta cada servidor que não
está aberto, todos respondiam o mesmo total; o principal (o de cima) sempre mostrava o número.
O retrato `ola` (tempo real) já filtrava certo, por isso o servidor aberto não tinha o problema.

## Correção
`naoLidasDaComunidade` (`server/src/dominio/leituras.ts`) aplica o mesmo filtro do `ola` — canais da comunidade e DMs
que aparecem nela (`listarDmsNaComunidade`, extraída de `tempo-real.ts` para `dms.ts`) — e é usada pela rota e pelo `ola`.
Commit: pendente.

## Prova
- Teste de regressão: `server/test/comunidades.test.ts::GET /api/nao-lidas conta só o servidor do endereço` — falhava (total 3 no principal), passa depois.
- Validação no ambiente: `npm run build`, `npm test`, `npm run lint` verdes.

## Prevenção
Uma função só decide "o que é deste servidor" para as não lidas (rota e tempo real).
