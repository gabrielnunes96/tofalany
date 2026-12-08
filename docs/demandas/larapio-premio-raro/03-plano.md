# Poção do Larápio com prêmio raro — Plano

> Demanda: `larapio-premio-raro` · 07/12/2026 · Situação: **aprovado em 07/12/2026** (o usuário autorizou seguir até o PR)

## Ordem e paralelismo
T1 (servidor), T2 (app), T3 (fecha). Em fila: cada uma depende da anterior.

## Tarefas
| ID | Tarefa | Stack | Depende de | Estado | WI | Commit |
| --- | --- | --- | --- | --- | --- | --- |
| T1 | Sorteio novo do roubo no servidor | node | — | a_fazer | — | — |
| T2 | Aviso especial do prêmio raro no app | front | T1 | a_fazer | — | — |
| T3 | Notas, E2E e validação completa | front | T2 | a_fazer | — | — |

## Definição de pronto (vale para toda tarefa)
- Testes dos critérios passando; build, lint e suíte completa verdes.
- Revisão feita e achados tratados; card em `cards/`.
- Commit "{mensagem} (Tn)".

## Riscos de execução
- Os testes atuais do roubo usam `sortear` fixo na ordem vítima → valor; a ordem passa a ser vítima → prêmio → valor.
