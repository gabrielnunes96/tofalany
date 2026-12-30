# Bug: no Windows, o app aparece como "electron" em vez de "ToFalany"

> Slug: `bug-nome-electron-no-windows` · Aberto em 30/12/2026 · Situação: **corrigido (branch `bugs-relatados`)**

## Sintoma
Envio #1 (TIOwilsu, app 0.25.1, Windows), literal: "Quando clico no botao do windows o nome do aplicativo aparece como "electron", sendo que o correto era aparecer o nome "ToFalany"".

Esperado: "ToFalany". Obtido: "electron". Onde: busca do menu Iniciar. Digitando "Electron", a melhor correspondência é um aplicativo "Electron" com o ícone do ToFalany (print do usuário, 30/12/2026).

## Reprodução
Instalar a 0.1.x no Windows, receber uma notificação do app e atualizar até a 0.25.1; buscar "Electron" no menu Iniciar. Ambiente: produção, instalador NSIS, Windows. O usuário (TIOwilsu) instalou uma das primeiras versões e foi só atualizando.

## Investigação
| Hipótese | Teste feito | Resultado |
| --- | --- | --- |
| Recurso de versão do .exe sem nome | `ToFalany.exe` extraído do `ToFalany-Setup-0.25.1.exe` da release | derrubada: FileDescription, ProductName, CompanyName, InternalName = "ToFalany" |
| `package.json` empacotado sem `productName` | `app.asar` extraído da release | derrubada: `productName: ToFalany` |
| Título da janela | `client/src/renderer/index.html:6`, `client/src/main/index.ts:99` | derrubada: "ToFalany" |
| AppUserModelId não definido | `client/src/main/integracao.ts:70` (`com.tofalany.app`, igual ao `appId` do atalho do NSIS) | derrubada |
| Painel de mídia do Windows (SMTC) | o print mostra o nome na busca do menu Iniciar, não no painel de mídia | derrubada |
| Atalho criado pelo próprio Electron com o nome do .exe antigo | `windows_toast_activator.cc` (Electron v45.2.3, `EnsureShortcut`) cria `Programs\<ProductName do .exe>.lnk` na primeira notificação; o `ToFalany.exe` do instalador 0.1.0 (`client/release`) tem ProductName e FileDescription "Electron" e CompanyName "GitHub, Inc."; o da 0.15.4 e o da 0.25.1, "ToFalany" | confirmada |

## Causa raiz
Causa: na 0.1.x o `.exe` saía sem os metadados do app (o builder não editava o executável), com o ProductName padrão "Electron". Na primeira notificação, o Electron criou `%APPDATA%\Microsoft\Windows\Start Menu\Programs\Electron.lnk`, com o AUMID `com.tofalany.app`, apontando para o `ToFalany.exe`.

Gatilho: as atualizações trocam o `.exe` (que hoje se chama "ToFalany"), mas ninguém apaga esse atalho. Ele não define ícone próprio e mostra o do `.exe` atual, por isso aparece "Electron" com o ícone do ToFalany. Afeta só quem usou a 0.1.x no Windows e recebeu alguma notificação.

## Correção
`client/src/main/integracao.ts` (`removerAtalhoAntigo`): no Windows empacotado, ao abrir, o app apaga o `Electron.lnk` da pasta Programas do usuário, só se o atalho for dele (AUMID `com.tofalany.app` ou alvo no próprio `.exe`, lido com `shell.readShortcutLink`). Atalho de outro app Electron fica. Falha na leitura só registra um aviso. Commit: "Corrige o app aparecer como \"Electron\" no menu Iniciar do Windows" (branch `bugs-relatados`).

## Prova
- Teste de regressão: `client/src/main/integracao.test.ts::bug-nome-electron-no-windows: apaga o Electron.lnk antigo do menu Iniciar só se ele for do ToFalany`: falhava antes da correção, passa depois.
- Validação no ambiente (30/12/2026, Linux): build, `npm test` (1295), lint e E2E (65 passaram, 4 pulos condicionais da suíte) verdes; com o `integracao.ts` sem a correção, o teste do bug falha. O menu Iniciar não reproduz no Linux.
- No Windows real: o Wilson abre a versão com a correção e confere que "Electron" sumiu da busca do menu Iniciar.

## Prevenção
O `signAndEditExecutable: true` (desde antes da 0.15.4) grava o nome no `.exe`, então nenhum atalho novo nasce com "Electron". A limpeza cobre quem ficou com o atalho antigo.
