# Poções e bônus de pontos — plano de desenvolvimento

> Demanda: `pocoes-e-bonus` · Base: técnica v1 (aprovada em 06/12/2026) · 06/12/2026 · Situação: **aprovado em 06/12/2026** ("pode fazer tudo até o PR")
> Fonte da verdade das tarefas: `tarefas.json`.

## Ordem e paralelismo
- Servidor: T1 → T2. Depois T3 (bônus) e T4 → T5 (compras) podem correr em paralelo.
- App: T8 só precisa de T3; T6 precisa de T5; T7 precisa de T3 e T5. T9 vem depois de T6.
- T10 fecha com E2E e a validação completa; T11 é manual, com o grupo.

## Tarefas
| ID | Tarefa | Stack | Depende de | Estado | WI | Commit |
| --- | --- | --- | --- | --- | --- | --- |
| T1 | Base: migração 027, dia em Brasília, config e contratos das poções | node | — | a_fazer | — | — |
| T2 | Servidor: crédito com fração, sequência diária e consumo das poções | node | T1 | a_fazer | — | — |
| T3 | Servidor: bônus de transmissão com jogo e jogando juntos (minuto inteiro) | node | T2 | a_fazer | — | — |
| T4 | Servidor: compra de impulso, grupo, caos e escudo | node | T2 | a_fazer | — | — |
| T5 | Servidor: poção roubada e aviso à vítima | node | T4 | a_fazer | — | — |
| T6 | App: seção Poções na loja, resultado e extrato | front | T5 | a_fazer | — | — |
| T7 | App: bônus e poções ativos no painel e aviso de roubo | front | T3, T5 | a_fazer | — | — |
| T8 | App: aviso de transmissão sem bônus levando a Configurações → Atividade | front | T3 | a_fazer | — | — |
| T9 | Novidades da versão: bônus e poções | front | T6 | a_fazer | — | — |
| T10 | E2E e validação completa | front | T6, T7, T8, T9 | a_fazer | — | — |
| T11 | Validação manual com o grupo | front | T10 | a_fazer | — | — |

## Cobertura dos critérios de aceite
| Critérios | Tarefa |
| --- | --- |
| CA-1 a CA-4, CA-7 a CA-9, CA-16, CA-17, CA-33 | T3 |
| CA-5, CA-6 | T8 (e T11 manual) |
| CA-10 a CA-15, CA-32 | T2 (CA-32 também em T10) |
| CA-18 a CA-25, CA-30, CA-31 | T4 (CA-21 e CA-31 começam em T1; telas em T6) |
| CA-26 a CA-28 | T5 (telas em T6 e T7; E2E em T10) |
| CA-29 | T7 |
| CA-34 | T9 |

## Riscos
- **T2 muda a assinatura de `creditar`**, que é o coração da loja atual. Os testes de pontos, loja e loja-dominio têm de continuar passando antes de seguir.
- **A migração 027 recria `pontos_movimentos`.** O teste parte de um banco na 026 com movimentos reais e confere que nada se perde.
- **Bônus de "minuto inteiro" (T3)** depende dos gatilhos novos de tela e atividade. Um gatilho esquecido erra a favor do usuário em até 15 s.
- **Transmissão de jogo real e roubo entre dois aparelhos** só se validam com pessoas (T11).
