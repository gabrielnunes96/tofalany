# Relatar bugs, sugerir melhorias e áudios — Plano

> Demanda: `relatar-bugs-e-melhorias` · 29/12/2026 · Situação: **implementada** (o usuário aprovou a técnica e autorizou montar o plano e implementar)

## Ordem e paralelismo
Em fila, de T1 a T5: cada uma usa o que a anterior entrega.

## Tarefas
| ID | Tarefa | Stack | Depende de | Estado | WI | Commit |
| --- | --- | --- | --- | --- | --- | --- |
| T1 | Envio e decisão de bugs e melhorias no servidor | node | — | feito | — | 7f7d78f |
| T2 | Áudio sugerido e notificação em tempo real no servidor | node | T1 | feito | — | 5abfdd9 |
| T3 | Tela do membro, sugestão na loja e pop-up no app | front | T2 | feito | — | 3118fc4 |
| T4 | Tela do administrador e contador no app | front | T3 | feito | — | bb19213 |
| T5 | E2E, notas da versão e validação completa | front | T4 | feito | — | 3dbfe3f |

## Definição de pronto (vale para toda tarefa)
- Testes dos critérios passando; build, lint e testes verdes.
- Revisão feita e achados tratados; card em `cards/`.
- Commit "{mensagem} (Tn)".

## Riscos de execução
- O extrato passa a ter `ganho` com `item`: conferir quem supõe que todo `ganho` é tempo em voz.
- `TelaPrincipal.tsx` é grande: mexer só nos pontos de encaixe.
