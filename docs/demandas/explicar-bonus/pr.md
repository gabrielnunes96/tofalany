## Explicação dos bônus de pontos no app

O painel abaixo do saldo mostrava "Sequência 1 dia" sem dizer o que era. Agora cada item explica o que é e quanto rende, com os números da configuração do servidor. Na loja, "Como ganhar pontos" explica a sequência por inteiro.

### O que muda
| Tarefa | O que muda para quem usa | Commit |
| --- | --- | --- |
| T1 | O `ola` traz os números dos bônus (`regrasBonus`: transmissão, jogar junto, % por dia, teto e minutos do dia); nada do caos nem do roubo | `0a79910` |
| T2 | Cada item do painel (Sequência, Transmitindo jogo, Jogando juntos, Impulso, Grupo, Escudo) mostra uma explicação ao passar o mouse, clicar ou focar pelo teclado; Esc fecha | `fc1a0bd` |
| T3 | "Como ganhar pontos" com +X% da transmissão e do jogar junto e a regra completa da sequência | `755cbf4` |
| T4 | Notas da 0.23.0, E2E e prints | `be036cc` |

### Impacto em quem usa o app
- **App novo com servidor antigo:** explica sem números ("rende mais", "até um limite").
- **App antigo com servidor novo:** ignora o campo novo.
- **Os números só aparecem depois que a VM for atualizada.**

### Como foi validado
- `npm run build` e `npm run lint` limpos.
- `npm test`: 1241 testes passando.
- `npm run test:e2e`: 64 passaram e 4 foram pulados (testes do pacote). O E2E roda o servidor com +7% por dia e confere a dica e a loja com esse número.
- Revisão por tarefa; os achados estão nos cards (`docs/demandas/explicar-bonus/cards/`).
- Prints: `docs/demandas/explicar-bonus/prints/dica-sequencia.png` e `como-ganhar.png`.

### Pendências e decisões
- As notas da 0.23.0 estão no PR; o bump e a tag ficam para quando a versão for gerada.

### Implantação
Merge, versão 0.23.0 (app) e atualizar a VM (para os números aparecerem).

🤖 Generated with [Claude Code](https://claude.com/claude-code)
