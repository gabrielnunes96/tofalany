# Bug: o app não reabre sozinho depois de atualizar no Windows 11

> Slug: `bug-app-nao-reabre-apos-atualizar` · Aberto em 06/12/2026 · Situação: **corrigido em 52bca55** (validação no Windows pendente)

## Sintoma
Relato do usuário: "um amigo (no win 11) relatou que o app nao abriu sozinho depois de att."
- **Esperado:** depois de "Reiniciar e atualizar", a tela de espera diz "Ele abre de novo sozinho em alguns segundos". O instalador roda e o ToFalany abre de novo na versão nova.
- **Obtido:** a atualização instalou, mas o app não reabriu. O amigo abriu à mão, e o app está na 0.21.0, funcionando.

## Reprodução
- Windows 11, instalador NSIS (`ToFalany-Setup-*.exe`), atualização da 0.20.0 para a 0.21.0 em 06/12/2026.
- Clicou em "Reiniciar e atualizar", ou em "Atualizar o app", e viu a tela "Atualizando o ToFalany…".
- Não se sabe se nas atualizações anteriores o app reabria.
- Caminho do código: `client/src/main/atualizacao.ts` (`atualizacao:instalar` → `abrirEsperaAtualizacao` → `autoUpdater.quitAndInstall(true, true)`).

## Investigação
| Hipótese | Teste feito | Resultado |
| --- | --- | --- |
| Instalador assistido (`oneClick: false`) em modo silencioso ignora o `--force-run` | Leitura de `app-builder-lib/templates/nsis/installSection.nsh:104-110` e `common.nsh:123-132` (26.18.0) e de `electron-updater/out/NsisUpdater.js:101-131` e `BaseUpdater.js:13-20` (6.8.11) | Derrubada: existe ramo `isForceRun && Silent` → `StartApp` (`ExecShellAsUser $launchLink`); os argumentos `--updated /S --force-run` chegam |
| Processo antigo ainda vivo → `requestSingleInstanceLock` do app novo falha → `app.exit(0)` em silêncio (`client/src/main/deeplink.ts:31-34`) | Leitura de `allowOnlyOneInstallerInstance.nsh:75-150` (o instalador espera/mata os processos de `$INSTDIR`); captura de som e uiohook rodam no próprio processo, sem filhos | Improvável, não eliminada (corrida entre o kill e a liberação do lock do Chromium; não dá para testar sem Windows) |
| Um `before-quit`/`quit` do app desvia para o `autoInstallOnAppQuit`, que instala sem reabrir | Leitura de `client/src/main/index.ts` e `BaseUpdater.js:14-24,70-90` | Derrubada para o clique em "Reiniciar": nenhum handler chama `preventDefault`/`app.exit`; o updater só instala e sai |
| A pessoa fechou o app (X ou "Sair" da bandeja) com a versão já baixada | `BaseUpdater.js:78-88`: ao sair, `install(true, false)`, sem `--force-run`, sem tela de espera | Mecanismo confirmado no código (instala e não reabre). Contradiz o relato ("clicou Reiniciar"); falta confirmar com o amigo |
| App novo morre ao ser lançado pelo instalador (`--updated`) | Leitura de `whenReady` (`index.ts`) e `deeplink.ts:5-14` | Sem indício no código |

Entre `v0.20.0` e `v0.21.0` nada mudou em `client/src/main` nem no `electron-builder.yml`: não é regressão da 0.21. O app não grava log (`autoUpdater.logger = null`), e a saída por instância duplicada é silenciosa; por isso o caso não pode ser fechado depois do fato.

## Causa raiz
Não confirmada (sem Windows e sem log). Candidatas: (1) o amigo fechou o app em vez de reiniciar (`autoInstallOnAppQuit` instala sem reabrir); (2) corrida do lock de instância única logo depois do kill do instalador (`deeplink.ts:31-34`, saída silenciosa); (3) falha no lançamento pelo instalador.

## Correção
Como a causa não pôde ser confirmada sem Windows e sem log, a correção cobre as três candidatas do fluxo "Reiniciar e atualizar" e deixa evidência para o próximo caso. Commit: `52bca55`.
- **Rede de segurança:** `client/src/main/espera-atualizacao.ts` (`SCRIPT_ESPERA`). A janela de espera, um PowerShell destacado que sobrevive ao app, recebe o exe do app, o instalador baixado (`downloadedFile` do `update-downloaded`) e o log. Depois de 20 s sem a marca "pronto", e com o processo do instalador já encerrado, ela abre o app uma vez e registra no log. Sem saber qual é o instalador, não abre nada, porque abrir no meio da cópia é pior. Se o instalador também abrir o app, a instância única deixa uma só.
- **Log** (`tofalany.log`) registra:
  - cada abertura do app empacotado, com a versão e se foi "depois de atualizar";
  - a saída por instância duplicada, que antes era silenciosa (`deeplink.ts`);
  - o pedido de instalação;
  - o resultado da janela de espera.
- **Fora desta correção:** fechar o app com a versão baixada (`autoInstallOnAppQuit`) continua instalando sem reabrir. A tela de espera não aparece nesse caso, então nada promete reabrir.

## Prova
- Testes de regressão (falhavam antes, passam depois):
  - `client/src/main/atualizacao.test.ts`: "a janela de espera recebe o app, o instalador baixado e o log…";
  - `client/src/main/espera-atualizacao.test.ts`: os argumentos do PowerShell e o conteúdo do script;
  - `client/src/main/deeplink.test.ts`: "outra instância aberta: avisa antes de sair".
- Suíte completa verde. A revisão foi estática: abrir o app só com o instalador encerrado, `try` no `Start-Process` e log da saída duplicada só no app empacotado.
- **Validação no ambiente pendente:** esta máquina não tem Windows nem PowerShell, e o script só é conferido pelo texto. A prova real é a próxima atualização num Windows: o app reabre, e o `tofalany.log` (em `%APPDATA%\ToFalany\logs`) mostra "abertura: versao X depois de atualizar" ou "atualizacao: a janela de espera abriu o app".

## Prevenção
Agora o app registra a abertura e a saída por instância duplicada, que antes eram invisíveis. Um próximo relato pode ser fechado lendo o `tofalany.log`.
