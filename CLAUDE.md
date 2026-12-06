# CLAUDE.md

**ToFalany**: app desktop privado de comunidade para até 4 amigos — texto, voz, vídeo e transmissão de tela. Uso pessoal, não comercial; prioridade é simplicidade, estabilidade e hospedagem barata. Processo no plugin `fluxo`; comandos e proteções em `.claude/projeto.json`.

## Arquitetura
| Pasta | Papel |
| --- | --- |
| `client/` | Electron + React + TypeScript (Vite); empacotado com electron-builder (.exe NSIS, .AppImage, .deb) |
| `server/` | Node.js + TypeScript, WebSocket, SQLite (better-sqlite3): contas, canais, texto, anexos, tokens do LiveKit |
| `deploy/` | docker-compose: server + LiveKit (SFU) + Caddy (HTTPS na VPS); imagens arm64/amd64 |

Mídia (voz/vídeo/tela) passa pelo LiveKit, nunca pelo servidor Node.

## Convenções
- Tudo em pt-BR na interface e nos documentos; código e identificadores em inglês.
- Sem telemetria, sem serviços pagos.

## Armadilhas conhecidas
- Rode os comandos npm a partir da raiz (workspaces); de dentro de `client/` ou `client/release` dá "Missing script".
- Prettier, quando reformatar: `--single-quote --print-width 160` (sem isso ele troca as aspas do arquivo inteiro).
- electron-builder: o .deb exige `homepage`; `electronVersion` no yml tem de ser a versão exata; `desktopName` (tofalany.desktop) é o .desktop que `setAsDefaultProtocolClient` usa no Linux. O AppImage registra o link pelo próprio atalho (`client/src/main/integracao.ts`).
- E2E do app empacotado (`e2e/empacotado.spec.ts`) só roda depois de `npm run build` e `npm run dist:linux`; é pulado se o pacote for mais velho que `out/`.
- E2E de voz: o microfone falso do Chromium é um apito que o RNNoise abafa; os testes de fala desligam a supressão. O indicador de fala do LiveKit é lento sob carga (voz.spec repete uma vez).
- Máquina de dev é Linux: build .exe a partir do Linux precisa de wine (ou CI/Windows).
- `npm run test:e2e` regrava os prints de `docs/demandas/*/prints` das demandas antigas; antes de commitar, volte os .png que não são da demanda (`git checkout -- '*.png'`).
- Teste de componente no `client` precisa de `// @vitest-environment jsdom` na primeira linha (sem isso: "document is not defined").
- Campo novo e opcional num DTO (compatibilidade com app/servidor antigo): o servidor novo manda sempre, inclusive `false`; ausente = servidor antigo. Omitir o `false` faz o app não distinguir os dois casos (bug pego na T8 de pocoes-e-bonus).
- `TelaConfiguracoes` lê `secaoInicial` só na primeira renderização: para abrir numa seção com ela já aberta, troque a `key` (veja `configChave` em `TelaPrincipal.tsx`).
- Notas da versão (`shared/src/novidades.ts`) podem entrar antes do bump: só aparecem para quem tem aquela versão ou mais nova. Sem números que a configuração do servidor muda (preço, multiplicador, faixa).
- Versão nova: bump no branch (`version` e `@tofalando/shared` nos três package.json + as mesmas linhas do lock, 10 linhas, sem `npm install`), merge do PR e tag `vX.Y.Z` anotada no merge da main; o push da tag dispara `release.yml` (instaladores, imagens e release, ~5 min).
- electron-updater: o evento `'error'` sai tanto de conferência que falhou quanto de download; falha de download se pega pela `downloadPromise` (o `checkForUpdates` durante um download reaproveita a mesma promessa). Veja `aoFalharDownload` em `client/src/main/atualizacao.ts`.
- E2E de elemento que pausa fora da tela (frascos, `IntersectionObserver`): role até ele e espere com `expect.poll` (o observer demora a avisar); print de uma seção maior que a janela com `locator.screenshot`.
- `gh pr edit` falha neste repositório (Projects classic descontinuado); para mudar a descrição do PR use `gh api -X PATCH repos/gabrielnunes96/tofalany/pulls/N -F body=@arquivo`.
