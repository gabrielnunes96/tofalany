# Não ir para a AFK enquanto assiste uma transmissão — Especificação funcional

> Demanda: `afk-assistindo-transmissao` · Versão 1 · 30/12/2026 · Situação: **aprovada em 30/12/2026**

## 1. Objetivo
Quem está mutado acompanhando a transmissão de tela de alguém não está ausente, mas hoje vai para a sala de AFK por inatividade. A pessoa deve continuar na chamada enquanto assiste.

## 2. Contexto
- Hoje (`mover-e-afk`, RN-7 e RN-8), vai para a AFK quem passa o tempo escolhido sem falar e sem mexer no teclado e no mouse. Ficam de fora só quem está transmitindo a tela ou com a câmera ligada.
- Quem assiste uma transmissão costuma ficar mutado e sem mexer no computador, então é levado para a AFK no meio da transmissão.
- Origem: melhoria enviada pelo app (envio #3, Shawdon, 30/12/2026), em `00-demanda.md`.
- O app já sabe quem está assistindo cada transmissão: é a mesma informação que mostra os espectadores e toca o som de quem entra para assistir.

## 3. Atores
| Ator | Papel |
| --- | --- |
| Membro em chamada | Assiste à transmissão de outra pessoa sem falar e sem mexer no computador |
| Administrador do servidor | Já escolhe a sala de AFK e o tempo; nada muda para ele |

## 4. Escopo
**Dentro:**
- Quem está assistindo uma transmissão de tela não vai para a AFK por inatividade.

**Fora (explícito):**
- Assistir à câmera de alguém (sem transmissão de tela): continua como hoje (D-2).
- Limite máximo para quem assiste (por exemplo, AFK depois de 2 horas assistindo): não há (D-3).
- Saber se a janela está de fato visível (minimizada, atrás de outra janela): conta a transmissão aberta no app (D-1).
- Mudanças na sala de AFK em si (mudo, pontos, volta, auditoria): continuam como em `mover-e-afk`.
- Responder às melhorias enviadas pelos membros: demanda à parte, depois desta.

## 5. Regras de negócio
| ID | Regra | Origem |
| --- | --- | --- |
| RN-1 | Não vai para a AFK por inatividade quem está assistindo uma transmissão de tela, além de quem já não ia (transmitindo ou com a câmera ligada). | Pedido do Shawdon; usuário (30/12/2026) |
| RN-2 | "Assistindo" é ter a transmissão de outra pessoa aberta no app, no painel ou na janela própria, mesmo com o app minimizado: é quem aparece como espectador dela. | Usuário, D-1 |
| RN-3 | Assistir só às câmeras dos outros não conta como assistindo. | Usuário, D-2 |
| RN-4 | Enquanto assiste, não há limite de tempo: a pessoa fica na chamada. | Usuário, D-3 |
| RN-5 | Quando deixa de assistir (fechou a transmissão ou ela acabou), volta a valer a regra de sempre: o tempo sem falar e sem mexer é contado como antes, sem zerar. Se já passou do limite, vai para a AFK na próxima conferência. | Assistente (mesma regra de câmera e transmissão hoje) |

## 6. Requisitos funcionais
| ID | Requisito | Regras |
| --- | --- | --- |
| RF-1 | O app não deve levar para a AFK, por inatividade, quem está assistindo uma transmissão de tela. | RN-1, RN-2, RN-3, RN-4 |
| RF-2 | Ao deixar de assistir, a ida para a AFK por inatividade deve voltar a valer como antes. | RN-5 |

## 7. Requisitos não funcionais
- Compatibilidade: a mudança é só no app; o servidor não muda. Quem estiver com o app antigo continua indo para a AFK assistindo, até atualizar.
- Sem custo extra: a conferência da inatividade continua no mesmo intervalo de hoje.

## 8. Critérios de aceite
- **CA-1** (RF-1, RN-1, RN-2) — Dado a AFK ligada com 5 min e Bia mutada assistindo à transmissão de Ana, quando passam 5 min sem Bia falar nem mexer no computador, então Bia continua na sala de voz.
- **CA-2** (RF-1, RN-2) — Dado o mesmo cenário com o app de Bia minimizado e a transmissão aberta, quando passam 5 min, então Bia continua na sala de voz.
- **CA-3** (RF-1, RN-4) — Dado Bia assistindo, quando passam 60 min sem falar nem mexer, então Bia continua na sala de voz.
- **CA-4** (RF-2, RN-5) — Dado Bia há mais de 5 min sem falar nem mexer, assistindo, quando fecha a transmissão (ou Ana para de transmitir), então Bia vai para a AFK na próxima conferência, com o aviso e o som de sempre.
- **CA-5** (RF-1, RN-3) — Dado Bia com só a câmera de Ana aberta, sem transmissão de tela, quando passam 5 min sem falar nem mexer, então Bia vai para a AFK, como hoje.
- **CA-6** (RF-1) — Dado Bia na sala sem assistir nada, câmera desligada e sem transmitir, quando passam 5 min sem falar nem mexer, então Bia vai para a AFK, como hoje.

## 9. Impacto em consumidores
Não se aplica: só o app muda, e nenhum contrato com o servidor é alterado.

## 10. Dúvidas em aberto
| # | Dúvida | Para quem | Resposta |
| --- | --- | --- | --- |
| D-1 | ~~O que conta como "assistindo"?~~ | Gabriel | 30/12: a transmissão aberta no app (painel ou janela própria), mesmo minimizado. |
| D-2 | ~~Assistir câmera também conta?~~ | Gabriel | 30/12: não, só transmissão de tela. |
| D-3 | ~~Limite máximo enquanto assiste?~~ | Gabriel | 30/12: sem limite. |
