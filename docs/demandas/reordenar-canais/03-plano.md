# Reordenar canais — Plano de desenvolvimento

> Demanda: `reordenar-canais` · Base: técnica v1 · 04/12/2026 · Situação: **aprovado em 04/12/2026** (usuário: "segue com o plano e implementa")
> Fonte da verdade das tarefas: `tarefas.json` (este arquivo traz a tabela gerada por `plano.py tabela` e a narrativa).

## Ordem e paralelismo
- T1 → T2 → T3 → T4, em sequência: o app depende do contrato do servidor (T1); a barra depende da ação e da permissão
  calculadas na tela (T2); arrastar (T3) e menu (T4) mexem no mesmo arquivo (`BarraLateral.tsx`), então não correm juntos.

## Tarefas
| ID | Tarefa | Stack | Depende de | Estado | WI | Commit |
| --- | --- | --- | --- | --- | --- | --- |
| T1 | Servidor: canal:mover com permissão, renumeração, auditoria e aviso a todos | node | — | a_fazer | — | — |
| T2 | App: aplicar a ordem nova ao vivo, ação moverCanal e texto da auditoria | front | T1 | a_fazer | — | — |
| T3 | Barra: arrastar canais de texto e salas de voz, sem quebrar o arrastar de pessoas | front | T2 | a_fazer | — | — |
| T4 | Barra: menu do canal com Mover para cima e Mover para baixo | front | T3 | a_fazer | — | — |

## Definição de pronto (vale para toda tarefa)
1. Critérios de aceite da tarefa cobertos por teste.
2. Suíte de testes verde (`npm test`).
3. Revisão sem achado grave pendente.
4. Validação no ambiente (`npm run build && npm test && npm run lint && npm run test:e2e`) registrada, ou o motivo de não validar.
5. Commit único da tarefa no formato do perfil.
6. tarefas.json atualizado com implementação, testes e validação.

## Riscos de execução
- E2E de voz/transmissão depende do ambiente (PipeWire): os e2e desta demanda ficam em `canais.spec.ts`, sem mídia.
- Arrastar no e2e (Electron + Playwright) pode exigir simular os eventos de drag; plano B: cobrir o arraste por teste de
  componente e validar no e2e pelo menu (T4).
