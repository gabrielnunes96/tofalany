# Não ir para a AFK enquanto assiste uma transmissão — Plano de desenvolvimento

> Demanda: `afk-assistindo-transmissao` · Base: técnica v1 · 30/12/2026 · Situação: **aprovado em 30/12/2026** (o usuário aprovou a técnica e pediu para seguir com o plano e implementar)
> Fonte da verdade das tarefas: `tarefas.json` (este arquivo traz a tabela gerada por `plano.py tabela` e a narrativa).

## Ordem e paralelismo
- T1 → T2 → T3, em sequência: o E2E (T2) precisa da regra (T1), e a validação manual (T3) precisa do app com as duas.
- Nada em paralelo: são três passos pequenos no mesmo trecho do app.

## Tarefas
| ID | Tarefa | Stack | Depende de | Estado | WI | Commit |
| --- | --- | --- | --- | --- | --- | --- |
| T1 | Quem assiste uma transmissão não vai para a AFK | front | — | a_fazer | — | — |
| T2 | E2E: assistindo fica na sala; fechou a transmissão, vai para a AFK | front | T1 | a_fazer | — | — |
| T3 | Validação manual com o grupo | front | T2 | a_fazer | — | — |

Cobertura: CA-1 (T1, T2), CA-2 (T3), CA-3 (T1), CA-4 (T1, T2), CA-5 (T1), CA-6 (T1).

## Definição de pronto (vale para toda tarefa)
1. Critérios de aceite da tarefa cobertos por teste.
2. Suíte de testes verde (`comandos.teste` do perfil).
3. Revisão sem achado grave pendente.
4. Validação no ambiente (`validacao` do perfil) registrada, ou o motivo de não validar.
5. Commit único da tarefa no formato do perfil.
6. Card/tarefas.json atualizado com implementação, testes e validação.

## Riscos de execução
- E2E de voz é lento sob carga (CLAUDE.md): o teste novo segue o padrão de espera do `voz.spec.ts`.
- CA-2 (minimizado) só se confere no Windows com pessoas reais (T3, `pare_e_pergunte` do perfil).
