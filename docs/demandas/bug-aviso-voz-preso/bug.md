# Bug: aviso verde da voz fica preso acima do painel do usuário

> Slug: `bug-aviso-voz-preso` · Aberto em 04/12/2026 · Situação: **corrigido (commit pendente)**

## Sintoma
Na voz, ao mover alguém várias vezes, ligar e desligar a câmera várias vezes ou tocar muitos áudios seguidos, aparece um
texto verde acima do nome do usuário (ex.: "Calma: muitas trocas seguidas.") que não some e não tem como fechar.
Confirmado com o usuário: o problema é ficar preso na tela.

## Reprodução
Entrar numa sala de voz e repetir uma ação até bater no limite do servidor; o aviso fica até sair da voz.

## Investigação
| Hipótese | Teste feito | Resultado |
| --- | --- | --- |
| O aviso da voz não tem tempo nem botão enquanto se está na voz | Leitura de `TelaPrincipal.tsx` | confirmada |

## Causa raiz
`client/src/renderer/telas/TelaPrincipal.tsx` (≈2380) — com `minhaVoz !== null`, `avisoVoz` era um `<p class="aviso-ok">`
sem temporizador e sem ×; o × só existia fora da voz.

## Correção
Componente `AvisoVoz` (`client/src/renderer/componentes/AvisoVoz.tsx`): some sozinho em 8 s (recomeça a cada aviso novo)
e tem o botão ×. Commit: pendente.

## Prova
- Teste de regressão: `client/src/renderer/componentes/AvisoVoz.test.tsx` — some sozinho, fecha no ×, aviso novo recomeça a contagem.
- Validação no ambiente: `npm run build`, `npm test`, `npm run lint` verdes.

## Prevenção
Aviso de resultado na voz é passageiro: usa `AvisoVoz`, não um `<p>` solto.
