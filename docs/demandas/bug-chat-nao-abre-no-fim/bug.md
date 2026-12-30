# Bug: o chat abre um pouco antes da última mensagem

> Slug: `bug-chat-nao-abre-no-fim` · Aberto em 30/12/2026 · Situação: **corrigido (branch `bugs-relatados`)**

## Sintoma
Envio #2 (Shawdon, app 0.25.1, Windows), literal: "quando abre o chat, ele não direciona para o final da conversa, ele sempre mostra algo um pouco anterior. Toda vez tem que descer a conversa pra ir até a mensagem mais atual".

Esperado: o chat abre na última mensagem. Obtido: abre um pouco acima, e é preciso rolar até o fim.

## Reprodução
Abrir um canal cujas últimas mensagens tenham link com prévia (ou imagem): a lista rola até o fim e, quando as prévias chegam, o conteúdo cresce e o fim fica abaixo da tela. Ambiente: produção, 0.25.1.

## Investigação
| Hipótese | Teste feito | Resultado |
| --- | --- | --- |
| GIF sem tamanho reservado | `GifMensagem.tsx`: `width`/`height` calculados do DTO | derrubada |
| Imagem anexada sem tamanho | `Anexos.tsx:95`: `width`/`height` do anexo | derrubada (quando o anexo tem as medidas) |
| Conteúdo que cresce depois de rolar até o fim | `MensagensCanal.tsx:290-306`: só rola no `useLayoutEffect` de `[mensagens]`; a prévia de link é buscada pelo app depois que a mensagem aparece (`Previa.tsx`, `ContextoPrevia`) e a imagem dela não tem tamanho | confirmada |

## Causa raiz
`client/src/renderer/componentes/MensagensCanal.tsx:290` — a lista só acompanha o fim quando a lista de mensagens muda, não quando a altura do conteúdo muda. Gatilho: o que cresce depois da primeira rolagem (prévias de link buscadas depois, a imagem delas, imagens carregando, reações) empurra o fim para baixo e ninguém rola de novo.

## Correção
`MensagensCanal.tsx`: um `ResizeObserver` observa a lista de mensagens (`ol`, que cresce com o conteúdo) e a caixa de rolagem (que encolhe, por exemplo, quando a faixa de resposta abre). Quando o tamanho muda e a pessoa estava no fim (`estavaNoFim`, o mesmo critério da rolagem por mensagem nova), a lista volta ao fim. Quem subiu para ler fica onde está. Vale para prévias, imagens, reações, tudo o que cresce depois.

Não vale em dois casos, pegos na revisão e no E2E `respostas.spec.ts` CA-11 (a primeira versão voltava ao fim no meio do "ir até a original"):
- enquanto a pessoa é levada até uma mensagem (`levandoAte`, durante o destaque de 2 s, ou com ida pendente): a rolagem suave começa perto do fim e o `onScroll` ainda a vê "no fim";
- numa janela antiga (`noFim === false`): o fim da lista não é o fim da conversa, e a página seguinte entrando lá puxaria para baixo, página após página.

Voltar ao fim por ação da pessoa (enviar texto ou GIF, "Ir para as mais recentes") encerra o `levandoAte` (`voltarAoFim`): sem isso, nos 2 s depois de um "ir até", o que crescesse depois de voltar ao fim não era acompanhado (achado da segunda revisão).

Commit: "Corrige o chat abrir um pouco antes da última mensagem" (branch `bugs-relatados`).

## Prova
- Teste de regressão: `client/src/renderer/componentes/MensagensCanal.test.tsx::bug-chat-nao-abre-no-fim: conteúdo que cresce depois (prévia, imagem) mantém o fim na tela; quem subiu para ler fica onde está`: falhava antes da correção (`expected 0 to be 600`), passa depois.
- `MensagensCanal.test.tsx::bug-chat-nao-abre-no-fim: levado até uma mensagem (já carregada ou numa janela antiga), o conteúdo crescer não volta ao fim`: falhava com a primeira versão (`expected 900 to be 590`). Mutação: sem a guarda do destaque falha (a); sem a da janela falha (b). O caso "enviou durante o destaque" falhava sem o `voltarAoFim` (`expected 590 to be 1000`).
- Validação no ambiente (30/12/2026, Linux), versão final: build, `npm test` (1297), lint e E2E (65 passaram, 4 pulos condicionais da suíte) verdes, incluindo `respostas.spec.ts` CA-11, que falhava com a primeira versão. Nenhum E2E mede a rolagem ao abrir o canal; a confirmação no uso real fica com o Shawdon.

## Prevenção
A lista acompanha a altura do conteúdo, não só a lista de mensagens: o que entrar depois (prévia, mídia, reação) não precisa reservar altura para o chat abrir no fim.
