## Poções animadas e aviso de versão nova mais rápido

Cada poção da loja ganha um frasco desenhado com a cara do nome e girando como numa vitrine: o caos é negro e viscoso, o escudo tem brilho de metal, o impulso solta faíscas. A "Poção roubada" passa a se chamar "Poção do Larápio".

Na mesma versão:
- o app confere se há versão nova a cada 15 minutos e avisa no canto já enquanto baixa;
- no Windows, a janela de espera abre o app se o instalador não o reabrir (bug relatado na 0.21.0).

### O que muda
| Tarefa | O que muda para quem usa | Commit |
| --- | --- | --- |
| Bug | No Windows, a janela de espera abre o app quando o instalador termina e o app não reabriu; o log registra a abertura e a instalação | `52bca55` |
| T1 | Componente `FrascoPocao`: cinco frascos em SVG, só transform e opacity, pausa fora da tela e para com "reduzir movimento" | `3baa7d2` |
| T2 | "Poção roubada" vira "Poção do Larápio" (o id continua `roubada`) | `b11d2d0` |
| T3 | Frasco nos cards, grande em "Confirmar compra" e pequeno no aviso de resultado | `38db5b1` |
| T4 | Conferência de versão a cada 15 minutos; estado `'baixando'` desde o começo do download; falha do download tira o aviso | `c1f327f` |
| T5 | Aviso do canto "ToFalany X está baixando…", só com "Depois"; ao terminar, "Reiniciar e atualizar" | `d45003d` |
| T6 | Notas da 0.22.0, E2E dos frascos e prints da loja nos seis temas | `49717e2` |

### Impacto em quem usa o app
- Só o app muda (e um texto de erro do servidor, com o nome novo). O servidor e o banco ficam como estão; o app antigo continua mostrando "Poção roubada".
- Quem está na 0.21.0 recebe a 0.22.0 pelo jeito antigo (até 1 hora, aviso só no fim). A conferência mais rápida vale a partir da 0.22.0.
- A consulta de 15 em 15 minutos baixa só o `latest.yml`; a versão é baixada uma vez.

### Como foi validado
- `npm run build` e `npm run lint` limpos.
- `npm test`: 1226 testes passando.
- `npm run test:e2e`: 63 passaram e 4 foram pulados (testes do pacote).
- Revisão por tarefa; os achados e o que foi feito com eles estão nos cards (`docs/demandas/pocoes-animadas/cards/`).
- Prints em `docs/demandas/pocoes-animadas/prints/`.

### Pendências e decisões
- **T7, validação manual, a fazer:**
  - ver os frascos girando na loja de verdade;
  - na próxima versão depois da 0.22.0, conferir o aviso "baixando" e depois "pronto para instalar" em até 15 minutos;
  - no Windows, conferir que o app reabre depois de atualizar.
- Risco aceito: um download que trava sem erro fica em "baixando" até o app reabrir.

### Implantação
Merge, tag `v0.22.0` e a release do GitHub Actions. O servidor só muda o texto de um erro, então a atualização da VM pode ficar para quando for conveniente.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
