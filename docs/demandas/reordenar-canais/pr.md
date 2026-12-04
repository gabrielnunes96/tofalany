## Reordenar canais

Permite organizar a ordem das salas de voz e dos canais de texto de um servidor (ex.: levar a sala AFK para o fim), com a mesma ordem para todos. Junto vão três correções de bugs relatados.

### O que muda
| Tarefa | O que muda para quem usa | Commit |
| --- | --- | --- |
| bug-tela-cheia-transmissao | Tela cheia da transmissão direto do painel ocupa a tela inteira (antes ficava em ~51% da altura; só dava certo passando pelo modo teatro). | `2bc3ae7` |
| bug-naolidas-servidor-errado | O número de não lidas aparece no ícone do servidor onde a mensagem chegou (antes `/api/nao-lidas` somava todas as comunidades da instalação e o número ia para o servidor de cima). | `d56aa9d` |
| bug-aviso-voz-preso | O aviso verde acima do painel do usuário na voz (ex.: "Calma: muitas trocas seguidas.") some sozinho em 8 s e tem botão ×. | `cd43fd4` |
| T1 | Servidor: `canal:mover` (só com Gerenciar canais), renumera a lista do tipo, audita `canal_movido` e avisa todos com `canal:reordenados`; `recursos.reordenarCanais` no `ola`. | `ad46eea` |
| T2 | App aplica a ordem nova ao vivo; auditoria mostra "moveu o canal "AFK" (da posição 2 para a 3)". | `921acfa` |
| T3 | Arrastar canais de texto e salas de voz na barra, com marca de onde cai; arrastar pessoas entre salas continua igual. | `4021979` |
| T4 | Menu do canal (clique direito, tecla de menu, Shift+F10) com "Mover para cima" / "Mover para baixo". | `cb55ed9` |

### Impacto em consumidores
- Protocolo: eventos novos `canal:mover` (cliente → servidor, com ack) e `canal:reordenados` (servidor → sala do servidor); campo opcional `recursos.reordenarCanais`; tipo de auditoria `canal_movido`.
- `GET /api/nao-lidas` passa a contar só os canais do servidor do endereço e as DMs que aparecem nele (mesmo filtro do `ola`).
- App antigo + servidor novo: não atualiza a ordem ao vivo, mas mostra a ordem nova ao reabrir. App novo + servidor antigo: as opções de mover não aparecem.
- App no celular (demanda suspensa): só exibe a ordem, que já vem do servidor.

### Como foi validado
- `npm run build && npm test && npm run lint && npm run test:e2e`: 1121 testes unitários e 61 e2e passando (4 e2e pulados no modo isolado por exigirem captura de tela).
- e2e novo em `client/e2e/canais.spec.ts`: o dono arrasta a AFK para o fim e sobe pelo menu; a outra pessoa vê em até 2 s e não consegue mover.
- Tela cheia: assert novo no e2e de transmissão (`voz.spec.ts`, CA-37), conferido no modo desktop; nesta máquina esse e2e falha antes numa checagem pré-existente do PipeWire (`vencord-screen-share`), sem relação com o PR.

### Pendências e decisões
- Não testado entre computadores diferentes com pessoas reais (arrastar com mouse real); coberto por e2e com dois apps na mesma máquina.
- Decisões da técnica: posição de destino recalculada no servidor, lista inteira do tipo no aviso, sem migração (os buracos de posição somem no primeiro movimento).

### Implantação
- Servidor (com `shared`) antes do app. Sem migração de banco. Rollback: versão anterior do servidor; o app novo esconde as opções sozinho.

Especificações: `docs/demandas/reordenar-canais/` e `docs/demandas/bug-*/bug.md` · Work items: —

🤖 Generated with [Claude Code](https://claude.com/claude-code)
