# Não ir para a AFK enquanto assiste uma transmissão — Especificação técnica

> Demanda: `afk-assistindo-transmissao` · Base: funcional v1 · 30/12/2026 · Situação: **aprovada em 30/12/2026**

## 1. Visão da solução
A vigia da AFK já existe no app e consulta `deveIrParaAfk` a cada 15 s. Ela passa a receber também se eu estou assistindo uma transmissão de tela, lido da loja: a transmissão de outra pessoa, na minha sala de voz, cuja lista `espectadores` (mantida pelo servidor) me contém. Assistindo, a função devolve `false`, como já faz para câmera e transmissão própria. O servidor não muda.

```text
PainelTransmissao (Assistir/fechar) -> tela:assistir -> servidor (tela.ts) -> tela:espectadores -> loja.transmissoes[].espectadores
vigia (TelaPrincipal, 15 s) -> assistindoTransmissao(transmissoes, minhaVoz, euId) -> deveIrParaAfk({ ..., assistindo }) -> não vai
```

## 2. Componentes afetados
| Repositório / projeto | Stack | O que muda | Arquivos-chave (existentes) |
| --- | --- | --- | --- |
| `client` (renderer) | front | `deveIrParaAfk` ganha o campo `assistindo`; nova função pura `assistindoTransmissao` | `client/src/renderer/estado/afk.ts:6-18` (checagem em `:16`) |
| `client` (renderer) | front | A vigia calcula e passa `assistindo` | `client/src/renderer/telas/TelaPrincipal.tsx:1785-1793` |
| `client` (testes) | front | Casos novos | `client/src/renderer/estado/afk.test.ts`; `client/e2e/voz.spec.ts:212-290` (AFK) e `:960-1000` (assistir) |

`PainelTransmissao.tsx`, `loja.ts`, o servidor e o `shared` não mudam.

## 3. Contratos
| Contrato | Antes | Depois | Compatibilidade |
| --- | --- | --- | --- |
| `deveIrParaAfk(e)` (função local do app) | `{ afk, minhaVoz, ociosoSegundos, ultimaFalaMs, agora, camera, tela }` | `+ assistindo: boolean` | Interna; 1 chamada (`TelaPrincipal.tsx:1785`) e o teste |
| `assistindoTransmissao(transmissoes, minhaVoz, euId)` | — | `TransmissaoDto[]`, `number \| null`, `number \| undefined` → `boolean` | Nova, pura |
| `TransmissaoDto.espectadores`, `tela:assistir`, `tela:espectadores`, `ola` | — | Inalterados; só passam a ser lidos também pela vigia | Servidor antigo sem `espectadores`: `assistindo` dá `false` e o comportamento é o de hoje |

## 4. Dados
Não se aplica: nada é gravado; a lista de espectadores já existe em memória no servidor e na loja.

## 5. Integrações externas
Não se aplica: só eventos Socket.IO do próprio projeto, já existentes. A mídia continua no LiveKit e não entra aqui.

## 6. Segurança
Não se aplica: sem autenticação, dado pessoal novo, pagamento ou upload. A presença na sala continua validada pelo servidor em `tela:assistir` (`server/src/realtime/tela.ts:136-137`).

## 7. Observabilidade
Nada novo. Ida para a AFK continua na auditoria do servidor (`mover-e-afk`, RN-12).

## 8. Estratégia de testes
| Critério de aceite | Teste unitário | Teste de contrato/integração | Validação no ambiente |
| --- | --- | --- | --- |
| CA-1 | `afk.test.ts`: parado e calado pelo tempo, `assistindo: true` → `false`; `assistindoTransmissao`: transmissão de outra pessoa na minha sala com eu em `espectadores` → `true` | E2E `voz.spec.ts`: ana assiste à transmissão do dono, fica ociosa e com o relógio da AFK adiantado (padrão de `:269-270`) → continua na sala | Com o grupo (T de validação manual) |
| CA-2 | `assistindoTransmissao` não depende da janela: a lista de espectadores não muda ao minimizar | — (minimizar no Linux sem tela não é confiável no harness) | Manual: assistir com o app minimizado no Windows |
| CA-3 | `deveIrParaAfk` com `ociosoSegundos` e `ultimaFalaMs` de 60 min e `assistindo: true` → `false` | — | — |
| CA-4 | `deveIrParaAfk` com o mesmo estado e `assistindo: false` → `true` (a contagem não zera: vem do sistema e da última fala) | E2E: ana fecha a transmissão (ou o dono para) e vai para a AFK na conferência seguinte | — |
| CA-5 | `assistindoTransmissao` sem transmissão de tela (só câmeras, que não têm espectadores) → `false` | — | — |
| CA-6 | Casos atuais de `afk.test.ts` com `assistindo: false` continuam valendo | E2E de AFK atual (`voz.spec.ts:212-290`) continua passando | — |
| Bordas | `assistindoTransmissao`: minha própria transmissão → `false`; transmissão de outra sala → `false`; `minhaVoz` nulo ou `euId` ausente → `false`; `espectadores` ausente (servidor antigo) → `false` | — | — |

## 9. Riscos e decisões
| # | Risco / decisão | Opções | Escolha e motivo |
| --- | --- | --- | --- |
| R-1 | Fonte de "estou assistindo" | (a) lista `espectadores` da loja, mantida pelo servidor; (b) estado local do `PainelTransmissao` (`useState`) levado para a vigia | **(a)**: é a definição da RN-2 ("quem aparece como espectador"), não pede mudar o painel e é o que os outros veem. Custo: se o `tela:assistir` falhar em silêncio (presença já caída, `TelaPrincipal.tsx:2730`), a pessoa não conta como assistindo e pode ir para a AFK, o mesmo que os outros veem. |
| R-2 | Queda e reconexão: o painel avisa `false` quando a conexão cai, e o espectador volta ao reconectar | — | Aceito: durante a queda a pessoa não está na voz para o servidor; ao reconectar, o `ola` traz a lista atualizada (`loja.ts:327`). |
| R-3 | Janela minimizada: o Chromium pode espaçar o intervalo de 15 s | — | Aceito: atrasa a conferência, não muda a regra. |
| R-4 | Transmissão de outra sala | — | Filtro por `canalVozId === minhaVoz`, embora o painel e o servidor já não deixem assistir fora da sala. |

## 10. Implantação e rollback
Só o app: sai na próxima versão (bump, tag e `release.yml`, como de costume). Servidor sem mudança. Desfazer: voltar a versão do app; nada fica gravado.

## 11. CI/CD
Nenhuma pipeline muda. A validação do perfil (`build`, `test`, `lint`, `test:e2e`) cobre a mudança.
