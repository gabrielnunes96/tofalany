# Explicação dos bônus de pontos no app — Especificação técnica

> Demanda: `explicar-bonus` · Versão 1 · 06/12/2026 · Situação: **aprovada em 06/12/2026** (o usuário autorizou seguir até o PR)

## 1. Visão da solução
O servidor manda as regras dos bônus no `ola` (campo novo `regrasBonus`, cópia de `config.pontos.bonus`). O app guarda no estado da loja e usa em dois lugares: cada item do painel (`IndicadoresPontos`) vira um botão com uma dica (`role="tooltip"`, ligada por `aria-describedby`) que aparece ao passar o mouse, focar ou clicar; e a seção "Como ganhar pontos" da `TelaLoja` monta as linhas com os números. Sem `regrasBonus` (servidor antigo), os textos saem sem números.

## 2. Componentes afetados
| Componente | Stack | Mudança | Arquivos |
| --- | --- | --- | --- |
| shared | TS | `RegrasBonusDto` e `OlaPayload.regrasBonus?` | `shared/src/loja.ts`, `shared/src/protocolo.ts:808` |
| server | Node | `ola` com `regrasBonus` | `server/src/realtime/tempo-real.ts:437` |
| client (renderer) | React | estado `regrasBonus`; dicas no painel; textos da loja; notas | `client/src/renderer/estado/loja.ts:61,194,313`; `componentes/IndicadoresPontos.tsx`; `telas/TelaLoja.tsx:321-340`; `telas/TelaPrincipal.tsx:2471,2724`; `estilos/base.css:1193` |

## 3. Contratos
| Contrato | Antes | Depois | Compatibilidade |
| --- | --- | --- | --- |
| `ola` | sem regras | `regrasBonus?: { transmissaoPct, juntosPct, sequenciaPctDia, sequenciaMaxPct, minutosDia }` | Opcional. O servidor novo manda sempre; ausente = servidor antigo (texto sem números). App antigo ignora. |
| `TelaLoja` | `comPocoes` | + `regrasBonus?` | interno |

## 4. Dados
Não se aplica: nada muda no banco; os números já estão em `config.pontos.bonus`.

## 5. Integrações externas
Não se aplica.

## 6. Segurança
Os números são configuração pública do jogo (já aparecem no efeito). A faixa do caos e o máximo do roubo não entram no `regrasBonus` (CA-8).

## 7. Observabilidade
Não se aplica.

## 8. Estratégia de testes
| CA | Unitário | Integração / E2E |
| --- | --- | --- |
| CA-1, CA-2, CA-3 | `IndicadoresPontos.test.tsx`: texto da dica de cada item com as regras padrão; 1 dia diz "começa amanhã"; 3 dias diz "+20%" | E2E: passar o mouse em "Sequência" mostra a dica (print) |
| CA-4 | `IndicadoresPontos.test.tsx`: item é botão com `aria-describedby` apontando para a dica; clique alterna | — |
| CA-5 | `TelaLoja.test.tsx`: linhas com 10 min, +10%, +50%, zera e +50% dos bônus | — |
| CA-6 | `IndicadoresPontos.test.tsx` e `TelaLoja.test.tsx` com regras +5%/dia; `server` teste do `ola` com `BONUS_SEQUENCIA_PCT_DIA=5` | — |
| CA-7 | testes sem `regrasBonus`: textos sem número e sem "undefined" | — |
| CA-8 | `regrasBonus` só tem as cinco chaves; nenhum texto tem a faixa do caos | — |

## 9. Riscos e decisões
| ID | Decisão | Alternativas | Escolha |
| --- | --- | --- | --- |
| D-1 | Onde mandar os números | (a) `ola`; (b) `LojaEstadoDto` (vai a cada minuto); (c) catálogo da loja (só ao abrir a loja) | **(a)**: é configuração do servidor, chega uma vez por conexão e o painel precisa sem abrir a loja. |
| D-2 | Como mostrar a dica | (a) dica própria em CSS (hover, foco, clique); (b) atributo `title` | **(a)**: `title` não aparece por teclado nem no clique, e demora. Sem biblioteca nova. |
| D-3 | Versão | — | Notas na próxima versão (0.23.0), sem números; o bump fica para quando o usuário pedir a versão. |

## 10. Implantação e rollback
Servidor e app independentes: app novo com servidor antigo explica sem números; os números aparecem quando a VM for atualizada. Rollback: voltar a versão.

## 11. CI/CD
Sem mudança.
