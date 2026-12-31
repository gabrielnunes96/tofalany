## Bugs e melhoria relatados pelo app (versão 0.26.0)

Os dois primeiros bugs e a primeira melhoria que chegaram por "Relatar bug ou sugerir", corrigidos e implementados, com as notas da versão creditando quem mandou.

### O que muda
| Item | O que muda para quem usa | Commit |
| --- | --- | --- |
| Bug (envio #1, TIOwilsu) `bug-nome-electron-no-windows` | No Windows, o atalho "Electron" que a 0.1.x deixou no menu Iniciar é apagado ao abrir o app (só se for do ToFalany) | `452b791` |
| Bug (envio #2, Shawdon) `bug-chat-nao-abre-no-fim` | O chat abre na última mensagem mesmo com prévias de link e imagens carregando depois; quem subiu para ler, ou foi levado até uma mensagem, não é puxado | `70390c1` |
| Melhoria (envio #3, Shawdon) `afk-assistindo-transmissao` T1 | Quem está assistindo à transmissão de alguém não vai para a AFK por inatividade | `79d6d68` |
| `afk-assistindo-transmissao` T2 | E2E: assistindo fica na sala; fechou a transmissão, vai para a AFK | `5d3aad9` |
| Notas e versão | Notas da 0.26.0 com os créditos; bump para 0.26.0 | `9993768`, `220cba8` |

### Impacto em consumidores
- Só o app muda; servidor, protocolo e banco ficam iguais. App novo com servidor antigo (sem a lista de espectadores): a AFK funciona como hoje.

### Como foi validado
- Testes: 1302 passando (`npm test`); build e lint verdes.
- E2E (`npm run test:e2e`): 65 passaram, 5 pulos condicionais (entre eles o E2E novo da AFK, que exige captura de tela).
- E2E da AFK no modo desktop (`npm run test:e2e:desktop -- -g afk-assistindo`): passou; sem a regra nova, falha no CA-1.
- Cada correção tem teste de regressão que falhava antes; detalhes em `bug.md` e nos cards.

### Pendências e decisões
- T3 da AFK (CA-2, app minimizado no Windows): validação manual com o grupo depois da release.
- Menu Iniciar (bug #1) e rolagem do chat (bug #2) no uso real: confirmação dos autores na versão nova.

### Implantação
- Só o app: tag `v0.26.0` no merge da main dispara `release.yml` (instaladores, imagens e release). Desfazer: voltar à versão anterior do app; nada é gravado.

Especificações: `docs/demandas/bug-nome-electron-no-windows/`, `docs/demandas/bug-chat-nao-abre-no-fim/`, `docs/demandas/afk-assistindo-transmissao/`

🤖 Generated with [Claude Code](https://claude.com/claude-code)
