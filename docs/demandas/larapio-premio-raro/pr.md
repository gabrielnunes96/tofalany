## Poção do Larápio com prêmio raro

A Poção do Larápio rendia pouco: o roubo saía de 0 a 500, com média de uns 250. Agora o sorteio é:
- em 99,9% das vezes, de 200 a 1.000;
- em 0,1% das vezes, o prêmio raro de 6.000, com o aviso "Golpe de mestre!" para quem roubou e para a vítima.

O roubo continua limitado ao saldo da vítima, e os números continuam escondidos no app.

### O que muda
| Tarefa | O que muda para quem usa | Commit |
| --- | --- | --- |
| T1 | Servidor: sorteio novo e configurações novas, validadas no boot. `premio` vai no resultado da compra e no aviso da vítima. | `9145abe` |
| T2 | App: "Golpe de mestre!" no resultado da compra e no aviso da vítima. | `c94653d` |
| T3 | Notas da 0.24.0, E2E com o prêmio forçado | `44bfb3d` |

**Configurações novas:**

| Configuração | Padrão |
| --- | --- |
| `POCAO_ROUBADA_MIN` | 200 |
| `POCAO_ROUBADA_MAX` | 1.000 (antes 500) |
| `POCAO_ROUBADA_PREMIO` | 6.000 |
| `POCAO_ROUBADA_PREMIO_POR_MIL` | 1 |

### Impacto em quem usa o app
- **Servidor novo com app antigo:** vale o sorteio novo, e o prêmio aparece como um roubo comum (com o valor certo).
- **VM:** não define nenhuma dessas configurações (conferido em 07/12/2026), então valem os padrões. O preço da poção lá é 400.
- **Média por uso:** ~600 roubados por 400 de preço, então a poção passa a dar lucro em média (~+200). Para empatar, defina `PRECO_POCAO_ROUBADA=600` na VM.

### Como foi validado
- `npm run build` e `npm run lint` limpos.
- `npm test`: 1253 testes passando. Um dos testes faz 100.000 sorteios reais e confere que o prêmio sai perto de 0,1%.
- `npm run test:e2e`: 64 passaram e 4 foram pulados (testes do pacote).
- Revisão por tarefa; os achados estão nos cards (`docs/demandas/larapio-premio-raro/cards/`).

### Implantação
Merge, versão 0.24.0 e atualizar a VM. O log da compra registra `premio`, então dá para conferir na VM quantas vezes o prêmio saiu.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
