# Explicação dos bônus de pontos no app — Plano

> Demanda: `explicar-bonus` · 06/12/2026 · Situação: **aprovado em 06/12/2026** (o usuário autorizou seguir até o PR)

## Ordem e paralelismo
T1 primeiro (contrato). T2 e T3 dependem só da T1. T4 fecha.

## Tarefas
| ID | Tarefa | Stack | Depende de | Estado | WI | Commit |
| --- | --- | --- | --- | --- | --- | --- |
| T1 | Regras dos bônus no ola | node | — | a_fazer | — | — |
| T2 | Dicas nos itens do painel | front | T1 | a_fazer | — | — |
| T3 | Como ganhar pontos com os números | front | T1 | a_fazer | — | — |
| T4 | Notas, E2E e validação completa | front | T2, T3 | a_fazer | — | — |

## Definição de pronto (vale para toda tarefa)
- Testes dos critérios passando; build, lint e suíte completa verdes.
- Revisão feita e achados tratados; card em `cards/`.
- Commit "{mensagem} (Tn)".

## Riscos de execução
- A dica no painel do canto inferior esquerdo pode ser cortada pela borda ou por um `overflow` do painel: conferir no print do E2E.
