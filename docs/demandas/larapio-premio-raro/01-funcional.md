# Poção do Larápio com prêmio raro — Especificação funcional

> Demanda: `larapio-premio-raro` · Versão 2 · 07/12/2026 · Situação: **aprovada em 07/12/2026**

## 1. Objetivo
A Poção do Larápio custa 600 e rouba de 0 a 500: em média, perde uns 350 pontos por uso. O sorteio passa a render perto do preço na maioria das vezes, com um prêmio raro e grande para dar emoção.

## 2. Contexto
- A poção (id `roubada`) veio da demanda `pocoes-e-bonus` (RN-16): sorteia uma vítima no canal de voz do comprador e passa para ele um valor entre 0 e 500, limitado ao saldo da vítima. A faixa não aparece no app.
- O preço e o máximo vêm das configurações `PRECO_POCAO_ROUBADA` (padrão 400) e `POCAO_ROUBADA_MAX` (padrão 500). Conferido em 07/12/2026: a VM não define nenhuma das duas, então lá a poção custa 400 e rouba até 500 (o usuário achava que custava 600, que é o preço do impulso e do grupo).
- O usuário pediu chances melhores e um máximo de 6.000 com chance de 0,1%.

## 3. Atores
| Ator | Papel |
| --- | --- |
| Membro que compra | Usa a poção e recebe o valor roubado. |
| Vítima | Perde o valor e recebe o aviso com quem roubou e quanto. |
| Administrador da instalação | Ajusta os números na configuração do servidor. |

## 4. Escopo
**Dentro:**
- Sorteio novo do valor roubado: faixa comum e prêmio raro.
- Aviso especial do prêmio raro, para quem roubou e para a vítima (precisa de versão nova do app).
- Os números ficam na configuração do servidor, com os padrões desta funcional.

**Fora (explícito):**
- Preço, limite diário e regra da vítima (RN-17 e RN-18 da `pocoes-e-bonus` continuam).
- Mostrar a faixa ou o prêmio raro no app (continua escondido, como na RN-16 da `pocoes-e-bonus`).
- A poção do caos.

## 5. Regras de negócio
| ID | Regra | Origem |
| --- | --- | --- |
| RN-1 | A cada uso, o valor roubado é sorteado assim: com chance de 0,1% (1 em 1.000), é o **prêmio raro de 6.000**; nos outros 99,9%, é um valor inteiro entre **200 e 1.000**, todos com a mesma chance. | Usuário, 07/12/2026 |
| RN-2 | O valor sorteado continua limitado ao saldo da vítima, que nunca fica negativo: com 150, ela perde 150; com 0, não perde nada. | `pocoes-e-bonus` RN-16 |
| RN-3 | Mínimo, máximo, prêmio raro e a chance do prêmio ficam na configuração do servidor, com os padrões da RN-1. A chance é configurada em "vezes por mil". | Assistente (padrão do projeto: números do jogo na configuração) |
| RN-4 | Com configuração inválida (mínimo maior que o máximo, chance acima de mil por mil), o servidor não sobe e mostra uma mensagem clara. | Padrão do projeto (configuração validada no início) |
| RN-5 | A faixa e o prêmio raro não aparecem no app. O aviso ao ladrão e à vítima continua mostrando só o valor de verdade. | `pocoes-e-bonus` RN-16 e RN-18 |
| RN-6 | Quando sai o prêmio raro e algum ponto é levado, os dois avisos são especiais e começam com "Golpe de mestre!": para quem roubou, "Golpe de mestre! Você roubou {valor} de {vítima}!"; para a vítima, "Golpe de mestre! {ladrão} roubou {valor} de você." Isso vale mesmo quando o saldo da vítima limitou o valor. Se nada foi levado (vítima sem saldo), fica o aviso de hoje. | Usuário, 07/12/2026 |

## 6. Requisitos funcionais
| ID | Requisito | Regras |
| --- | --- | --- |
| RF-1 | O servidor deve sortear o valor roubado pela RN-1, limitado pela RN-2. | RN-1, RN-2 |
| RF-2 | O servidor deve ler da configuração o mínimo, o máximo, o prêmio e a chance, com os padrões da RN-1, e recusar configuração inválida. | RN-3, RN-4 |
| RF-3 | O servidor deve informar, no resultado da compra e no aviso da vítima, que saiu o prêmio raro; o app mostra o aviso especial. | RN-6 |

## 7. Requisitos não funcionais
- **Sorteio:** usa o mesmo gerador seguro do caos e do roubo de hoje.
- **Compatibilidade:** o app antigo ignora a marca do prêmio raro e mostra o aviso de hoje (com o valor certo). O servidor antigo nunca manda a marca.
- **Configuração na VM:** se a VM já definir `POCAO_ROUBADA_MAX`, é preciso conferir esse valor, porque ele passa a ser o máximo da faixa comum.

## 8. Critérios de aceite
- **CA-1** (RF-1, RN-1) — Dado o sorteio comum, quando sai qualquer valor, então ele está entre 200 e 1.000, e os dois extremos podem sair.
- **CA-2** (RF-1, RN-1) — Dado que saiu o prêmio raro (a chance de 1 em 1.000), quando a vítima tem 10.000 pontos, então o ladrão recebe 6.000 e a vítima fica com 4.000.
- **CA-3** (RF-1, RN-1) — Dados 100.000 usos simulados com o sorteio real, então o prêmio raro sai entre 0,05% e 0,15% das vezes, e nenhum valor comum fica fora de 200 a 1.000.
- **CA-4** (RF-1, RN-2) — Dado uma vítima com 150 pontos, quando o sorteio dá 800 (ou o prêmio raro), então ela perde 150 e fica com 0.
- **CA-5** (RF-2, RN-3) — Dada a configuração com mínimo 100, máximo 300, prêmio 2.000 e chance de 10 por mil, então os sorteios respeitam esses números.
- **CA-6** (RF-2, RN-4) — Dado o mínimo maior que o máximo (ou a chance acima de 1.000 por mil), quando o servidor sobe, então ele para com uma mensagem que diz qual configuração está errada.
- **CA-7** (RN-5) — Dado o app, então nenhum texto fixo mostra 200, 1.000, 6.000 nem a chance do prêmio, e o aviso do roubo mostra só o valor levado.
- **CA-8** (RF-3, RN-6) — Dado que saiu o prêmio raro, Beto tem 10.000 e Ana roubou, quando a compra termina, então Ana vê "Golpe de mestre! Você roubou 6.000 pontos de Beto!" e Beto vê "Golpe de mestre! ana roubou 6.000 pontos de você."
- **CA-9** (RN-6) — Dado que saiu o prêmio raro e a vítima tinha 0 pontos, então os avisos são os de hoje (sem "Golpe de mestre!").
- **CA-10** (RF-3) — Dado um roubo comum, então o resultado e o aviso da vítima vêm marcados como comuns (sem a marca do prêmio), e os avisos são os de hoje.

## 9. Impacto em consumidores
- **Servidor:**
  - novas configurações: `POCAO_ROUBADA_MIN`, `POCAO_ROUBADA_PREMIO` e `POCAO_ROUBADA_PREMIO_POR_MIL`;
  - `POCAO_ROUBADA_MAX` muda de padrão (de 500 para 1.000) e de papel: passa a ser o máximo da faixa comum.
- **App:** aviso especial do prêmio raro (versão nova do app). O app antigo mostra o aviso de hoje.
- **Funcional `pocoes-e-bonus`:** a RN-16 de lá passa a valer com o sorteio desta demanda.
- **Notas da versão:** uma nota curta, sem números (ex.: a Poção do Larápio rende mais e tem um golpe de mestre raro).

## 10. Dúvidas em aberto
Nenhuma. Decisões do usuário em 07/12/2026: faixa comum de 200 a 1.000; prêmio raro de 6.000 com 0,1%; aviso especial (RN-6).

> Aprovação: a especificação técnica só começa com esta seção vazia (ou com as dúvidas restantes marcadas como não bloqueantes) e com a aprovação registrada no topo.
