# Poções animadas e aviso de versão nova mais rápido — Plano de desenvolvimento

> Demanda: `pocoes-animadas` · Base: técnica v1 · 06/12/2026 · Situação: **aprovado em 06/12/2026**
> Fonte da verdade das tarefas: `tarefas.json` (este arquivo traz a tabela gerada por `plano.py tabela` e a narrativa).

## Ordem e paralelismo
- **Poções:** T1 (componente do frasco) e T2 (nome do Larápio) não dependem uma da outra. A T3 junta as duas na loja.
- **Atualização:** a T4 (processo principal) vem antes da T5 (aviso do canto), porque a T5 usa o estado `'baixando'` que a T4 cria.
- **As duas frentes** (T1–T3 e T4–T5) são independentes e mexem em arquivos diferentes.
- **T6** fecha com as notas da 0.22.0, os E2E, os prints dos 6 temas e a suíte completa.
- **T7** é manual, com a 0.22.0 publicada.
- **Já feito nesta branch:** a correção `bug-app-nao-reabre-apos-atualizar` (52bca55), que sai na mesma versão.

## Tarefas
| ID | Tarefa | Stack | Depende de | Estado | WI | Commit |
| --- | --- | --- | --- | --- | --- | --- |
| T1 | Componente FrascoPocao com os cinco frascos animados | front | — | a_fazer | — | — |
| T2 | Nome Poção do Larápio | node | — | a_fazer | — | — |
| T3 | Frasco nos cards, na confirmação e no resultado da loja | front | T1, T2 | a_fazer | — | — |
| T4 | Atualização: conferência a cada 15 min e estado 'baixando' no processo principal | front | — | a_fazer | — | — |
| T5 | Aviso do canto mostra 'baixando' | front | T4 | a_fazer | — | — |
| T6 | Novidades da 0.22.0, E2E, prints dos temas e validação completa | front | T3, T5 | a_fazer | — | — |
| T7 | Validação manual na 0.22.0 | front | T6 | a_fazer | — | — |

## Cobertura dos critérios de aceite
| Critérios | Tarefa |
| --- | --- |
| CA-1, CA-2, CA-4, CA-7, CA-9 | T1 (CA-1 também na T3; CA-4 também na T6; CA-9 também na T7) |
| CA-11 | T2 |
| CA-5, CA-6, CA-10 | T3 (CA-6 também na T6) |
| CA-12, CA-13, CA-15 | T4 e T5 (CA-12 e CA-13 também na T7) |
| CA-14 | T5 |
| CA-3, CA-8 | T6 |

## Definição de pronto (vale para toda tarefa)
1. Critérios de aceite da tarefa cobertos por teste.
2. Suíte de testes verde (`npm test`).
3. Revisão sem achado grave pendente.
4. Validação no ambiente (`validacao` do perfil) registrada, ou o motivo de não validar.
5. Commit único da tarefa no formato do perfil.
6. Card/tarefas.json atualizado com implementação, testes e validação.

## Riscos de execução
- **Animação no jsdom:** o jsdom não roda animação CSS. O giro e o "reduzir movimento" só se provam no E2E (Electron), com `getAnimations()` e `emulateMedia`.
- **Contraste nos temas:** o tema gibi pode ser claro. Se algum frasco sumir nos prints da T6, ajusto o contorno antes de fechar.
- **Atualização real:** não há E2E. Os testes mockam o `autoUpdater`, e a prova é a T7, na atualização para a 0.22.0.
- **Notas da 0.22.0:** o texto precisa da aprovação do usuário antes de gerar a versão.
