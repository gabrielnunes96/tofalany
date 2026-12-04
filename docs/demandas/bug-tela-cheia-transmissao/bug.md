# Bug: tela cheia da transmissão fica pequena

> Slug: `bug-tela-cheia-transmissao` · Aberto em 04/12/2026 · Situação: **corrigido (commit pendente)**

## Sintoma
Assistindo a transmissão de alguém, o botão "Tela cheia" direto do painel deixa o vídeo pequeno ("bug na resolução").
Só fica certo entrando antes no modo teatro e depois em tela cheia.

## Reprodução
Dois apps na mesma sala de voz; um transmite; o outro clica Assistir → Tela cheia.
Medido no e2e: o vídeo ocupava 0,509 da altura da tela.

## Investigação
| Hipótese | Teste feito | Resultado |
| --- | --- | --- |
| Regra que reserva espaço para o chat vence a regra da tela cheia | Comparação de especificidade em `base.css`; e2e medindo a altura | confirmada |

## Causa raiz
`client/src/renderer/estilos/base.css:664-667` — `.conteudo:has(> .transmissao-grande:not(.teatro, .em-janela)) > … video { max-height: … 60vh … }`
(especificidade 0,5,1) vence `.transmissao-grande:fullscreen video { max-height: none }` (0,2,1). No modo teatro a classe
`.teatro` tira o painel dessas regras, por isso o caminho teatro → tela cheia funcionava.

## Correção
`:fullscreen` entra nos `:not(…)` dessas regras: em tela cheia o painel não divide espaço com o chat. Commit: pendente.

## Prova
- Teste de regressão: `client/e2e/voz.spec.ts` (CA-37) — Tela cheia direto do painel exige vídeo > 95% da altura; falhava (0,509), passa depois.
- Validação no ambiente: e2e de transmissão rodado na máquina de dev. Nessa máquina ele falha antes numa checagem
  pré-existente do PipeWire (`vencord-screen-share` ausente), sem relação com este bug; para a prova ela foi rodada como `expect.soft`.

## Prevenção
Regra nova de layout para a transmissão precisa excluir `.teatro`, `.em-janela` e `:fullscreen`.
