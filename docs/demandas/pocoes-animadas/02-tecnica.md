# Poções animadas e aviso de versão nova mais rápido — Especificação técnica

> Demanda: `pocoes-animadas` · Base: funcional v2 · 06/12/2026 · Situação: **aprovada em 06/12/2026**

## 1. Visão da solução
Os frascos do protótipo aprovado (`prototipo/pocoes.html`, `prototipo/notas.md`) viram um componente React, `FrascoPocao`. Ele desenha um `<svg>` por poção, e o CSS das animações vai para `base.css`. A `TelaLoja` usa o frasco em três pontos: nos cards, no diálogo "Confirmar compra" e no aviso de resultado. Fora da tela, um `IntersectionObserver` pausa as animações. Com `prefers-reduced-motion`, o CSS deixa o frasco parado.

O nome novo sai de uma linha em `ITENS_POCAO`, no `shared`, e de uma mensagem de erro no servidor.

Na atualização, o processo principal confere a cada 15 minutos. O estado `EstadoAtualizacao` ganha o modo `'baixando'`, que o aviso do canto mostra desde o começo do download.

```text
shared ITENS_POCAO (nome)  ──►  TelaLoja ──► FrascoPocao (card / confirmação / resultado)
                                                  └── base.css (.frasco-*, keyframes, reduced-motion, pausado)

electron-updater ──update-available (sozinho)──► atualizacao.ts ──'atualizacao:estado' {modo:'baixando'}──► AvisoAtualizacao
                 ──update-downloaded──────────►               ──'atualizacao:estado' {modo:'reiniciar'}──►
                 ──error (durante o download)─►               ──'atualizacao:estado' null (some) ────────►
```

## 2. Componentes afetados
| Repositório / projeto | Stack | O que muda | Arquivos-chave (existentes) |
| --- | --- | --- | --- |
| shared | TS | Nome "Poção do Larápio"; notas da 0.22.0 | `shared/src/loja.ts:97`; `shared/src/novidades.ts:12` |
| server | Node | Só o texto do erro do limite diário da roubada | `server/src/dominio/loja.ts:316` |
| client (renderer) | React | Componente `FrascoPocao` novo; frasco nos cards, no diálogo e no resultado (o `aviso` guarda a poção); modo `'baixando'` no aviso do canto | `client/src/renderer/telas/TelaLoja.tsx:105,229,338-341,433-447,546-560`; `client/src/renderer/componentes/AvisoAtualizacao.tsx:6,42-57`; `client/src/renderer/componentes/AtualizarAgora.tsx:54-59`; `client/src/renderer/estilos/base.css:1178-1234` |
| client (main/preload) | Electron | Intervalo de 15 min; `'baixando'` no `update-available`; erro de download limpa o estado; "Atualizar o app" durante o download marca `pedido` | `client/src/main/atualizacao.ts:10-20,107-111,127-165`; `client/src/preload/api.ts:90-113`; `client/src/preload/index.ts:91-111` |

## 3. Contratos
| Contrato | Antes | Depois | Compatibilidade |
| --- | --- | --- | --- |
| `EstadoAtualizacao.modo` (IPC `atualizacao:estado`, main → janela) | `'reiniciar' \| 'pagina'` | `'baixando' \| 'reiniciar' \| 'pagina'` | Main e janela saem no mesmo build; não há consumidor externo. |
| IPC `atualizacao:estado` | só envia o estado | pode enviar `null` (o download falhou: o aviso some) | Mesmo build. |
| `ITENS_POCAO[roubada].nome` | "Poção roubada" | "Poção do Larápio" | O `id` `'roubada'` não muda (contrato com o servidor e o banco). Um app antigo continua mostrando o nome antigo. |
| Erro `limite_diario` da roubada (texto) | "Você já usou a poção roubada hoje." | "Você já usou a Poção do Larápio hoje." | Só o texto. O código `limite_diario` continua igual. |

Rotas, eventos do socket e banco não mudam.

## 4. Dados
Não se aplica: nenhuma tabela, migração nem dado guardado muda.

## 5. Integrações externas
- **GitHub Releases** (via electron-updater 6.8.11). Cada conferência baixa só o `latest.yml` / `latest-linux.yml`, de poucos KB. Passar para uma conferência a cada 15 minutos dá 4 por hora por app, com 4 amigos, bem abaixo do limite de requisições anônimas do GitHub.
- Quando a conferência acha a versão e o download já está em andamento, o electron-updater reaproveita esse download (`AppUpdater.js:443-446`) e emite `update-available` de novo. O app reenvia `'baixando'`, que é idempotente.
- Sem internet ou com o GitHub fora, a conferência falha em silêncio e tenta de novo na rodada seguinte, como hoje.

## 6. Segurança
Não se aplica: não há autenticação, dado pessoal, upload nem superfície nova. Os IPCs `atualizacao:*` continuam com a checagem `daJanela` que já existe. O SVG é estático, sem conteúdo vindo do servidor.

## 7. Observabilidade
O `tofalany.log` registra:
- `atualizacao: download: erro` quando o download falha (já existe para o "Atualizar o app"; passa a valer também para o download automático);
- a instalação e a abertura, que vieram da correção `bug-app-nao-reabre-apos-atualizar`.

## 8. Estratégia de testes
| Critério de aceite | Teste unitário | Teste de contrato/integração | Validação no ambiente |
| --- | --- | --- | --- |
| CA-1 | `FrascoPocao.test.tsx`: cada tipo desenha um SVG com a classe `frasco-<tipo>`; os cinco são diferentes | `TelaLoja.pocoes.test.tsx`: cada card tem o frasco | Print da loja (E2E) |
| CA-2 | `FrascoPocao.test.tsx`: o caos tem as gotas e o gradiente negro/roxo | — | Print e GIF (aprovados no protótipo) |
| CA-3 | — (o jsdom não roda animação CSS) | E2E: `getAnimations().length > 0` no frasco, e o frasco continua em pé (sem `rotate` no transform do frasco) | Olhar no app |
| CA-4 | `FrascoPocao.test.tsx`: com `matchMedia` falso de movimento reduzido, nada muda no DOM (o CSS é que para) | E2E com `reducedMotion: 'reduce'` do Playwright (`page.emulateMedia`): `getAnimations()` vazio no frasco | — |
| CA-5 | `TelaLoja.pocoes.test.tsx`: o diálogo de compra de poção tem o frasco com a classe de tamanho grande | — | — |
| CA-6 | `TelaLoja.pocoes.test.tsx`: depois do caos, o aviso de resultado tem o frasco do caos | E2E `pocoes.spec.ts` | — |
| CA-7 | `FrascoPocao.test.tsx`: `aria-hidden="true"` e `focusable="false"`; o nome segue no `h3` | — | — |
| CA-8 | — | E2E: print da loja em cada um dos 6 temas (`neon`, `breu`, `aurora` pela Aparência; `cinzas`, `arcano`, `gibi` pela prévia da loja) em `docs/demandas/pocoes-animadas/prints/` | Conferir os prints |
| CA-9 | `FrascoPocao.test.tsx`: fora da tela (IntersectionObserver falso) o SVG ganha a classe `frasco-pausado` | — | Rolar a loja no app; sem engasgo |
| CA-10 | Os testes atuais de temas, vales e áudios continuam passando | `loja.spec.ts` sem mudança | — |
| CA-11 | `TelaLoja.pocoes.test.tsx`: card, confirmação e extrato com "Poção do Larápio" | `server/test/pocoes-roubada.test.ts`: mensagem nova no `limite_diario` | — |
| CA-12 | `atualizacao.test.ts` (relógio falso): uma release nova é conferida em até 15 min, mesmo com uma conferência da bandeja logo antes | — | Manual: deixar o app aberto e publicar a versão |
| CA-13 | `atualizacao.test.ts`: `update-available` no Windows envia `'baixando'`; `update-downloaded` envia `'reiniciar'`. `AvisoAtualizacao.test.tsx`: `'baixando'` mostra "está baixando" sem botão de instalar | — | Manual na atualização para a 0.22.0 |
| CA-14 | `AvisoAtualizacao.test.tsx`: "Depois" no `'baixando'`; quando chega o `'reiniciar'`, o aviso aparece | — | — |
| CA-15 | `AvisoAtualizacao.test.tsx` (já existe para `'pagina'`) e `atualizacao.test.ts` (pacote que não se atualiza sozinho continua com `'pagina'`) | — | — |

## 9. Riscos e decisões
| # | Risco / decisão | Opções | Escolha e motivo |
| --- | --- | --- | --- |
| D-1 | Forma dos frascos | (a) SVG inline em componente React com CSS; (b) GIF/WebP; (c) Lottie/canvas | **(a)**. Sem dependência nova nem imagem pesada (RNF). Segue o padrão do `Icone.tsx` (`aria-hidden`, `focusable="false"`). Os ids de gradiente e `clipPath` vêm de `useId`, porque card, diálogo e aviso podem estar na tela juntos. |
| D-2 | Pausar fora da tela (RNF) | (a) `IntersectionObserver` por frasco, aplicando `frasco-pausado` (`animation-play-state: paused`); (b) não pausar | **(a)**, com o padrão de `PainelGif.tsx:104-106`: sem `IntersectionObserver` (jsdom), o frasco fica animado. Ao sair da loja, a tela desmonta e tudo para sozinho. |
| D-3 | Erro do servidor "poção roubada" (RN-8 × §9 da funcional, que dizia "servidor não muda") | (a) mudar o texto no servidor; (b) deixar | **(a)**. O app mostra essa mensagem (`TelaLoja.tsx:239`), e a RN-8 pede o nome novo em todo lugar onde o app mostra. É só um texto, sem contrato. O `id` e o código do erro continuam iguais. |
| D-4 | O aviso de resultado da roubada não cita o nome da poção ("Você roubou X de Y!") | (a) incluir o nome; (b) manter | **(b)**. A RN-8 troca o nome onde ele aparece, e esse texto não tem nome. O frasco do Larápio ao lado do aviso (RF-3) já identifica a poção. |
| D-5 | Tique de 15 min × mínimo de 10 min entre conferências (uma conferência da bandeja pode fazer o tique pular, chegando a até 23 min) | (a) o relógio ignora o mínimo, que vale só para a volta da bandeja; (b) baixar o mínimo | **(a)**. Garante a CA-12, "em até 15 minutos". O mínimo continua evitando rajadas quando a janela volta da bandeja várias vezes. |
| D-6 | Erro durante o download deixa o aviso preso em "baixando" | (a) o aviso some (estado `null`), registra no log e a próxima conferência tenta de novo; (b) mostrar "não deu para baixar" | **(a)**. A pessoa não tem o que fazer com o erro, e a próxima rodada (até 15 min) tenta sozinha. O "Atualizar o app" continua mostrando a falha como hoje. Para distinguir do erro de uma conferência (que não mexe no estado), o app só limpa quando o estado está em `'baixando'`. |
| D-7 | "Atualizar o app" durante um download automático | (a) marcar `pedido` no estado `'baixando'`, para o canto sumir e o `AtualizarAgora` conduzir; (b) deixar os dois | **(a)**. Evita dois avisos ao mesmo tempo. Segue a regra atual do `pedido`. |
| D-8 | Percentual do download no canto | (a) não mostrar; (b) mostrar | **(a)**. A funcional não pede. O percentual continua só no "Atualizar o app". |
| D-9 | Versão e notas | — | A próxima versão é a **0.22.0**, com duas notas novas (poções animadas e Larápio; aviso de versão nova). O texto vai para aprovação do usuário antes de gerar a versão, como na 0.21.0. |
| R-1 | Contraste dos frascos em temas claros (gibi) | — | Duplo contorno do protótipo (escuro por fora, claro por dentro). Conferir nos prints da CA-8 e ajustar o contorno se precisar. |
| R-2 | Desempenho com 5 frascos (cerca de 30 animações cada) | — | Só `transform` e `opacity`, sem `filter` e sem animar atributo de SVG (`d`, `cx`, `fill`). Pausa fora da tela (D-2). |
| R-3 | CSS sobrescrevendo o atributo `transform` do SVG | — | A posição fica num `<g transform>` de fora e a animação num `<g>` de dentro, como no protótipo (`notas.md`). |
| R-4 | O comportamento real da atualização não tem E2E | — | Os testes mockam o `autoUpdater`. A prova real é a atualização para a 0.22.0 no Windows e no Linux (manual). |

## 10. Implantação e rollback
- **Ordem:** servidor e app saem juntos na 0.22.0. A ordem entre eles não importa, porque a mudança no servidor é só de texto. Sem migração e sem feature flag.
- **Quem está na 0.21.0** recebe a 0.22.0 pelo jeito antigo (até 1 hora, aviso só no fim do download). A conferência mais rápida vale a partir da 0.22.0.
- **Rollback:** publicar a versão anterior de novo ou uma correção. Não há dado para desfazer.

## 11. CI/CD
Não há CI no perfil (`ci: nenhum`). A validação é local: `npm run build`, `npm run lint`, `npm test` e `npm run test:e2e`, sempre na raiz. A release sai pela tag `v0.22.0` (`release.yml`), como na 0.21.0.

> Aprovação: o plano só começa com esta especificação aprovada (registrada no topo).
