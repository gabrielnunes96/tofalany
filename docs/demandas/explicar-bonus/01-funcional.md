# Explicação dos bônus de pontos no app — Especificação funcional

> Demanda: `explicar-bonus` · Versão 1 · 06/12/2026 · Situação: **aprovada em 06/12/2026**

## 1. Objetivo
Quem vê "Sequência 1 dia" (ou outro bônus) abaixo do saldo precisa entender, sem perguntar a ninguém, o que é aquilo, quanto rende e o que fazer para manter. O app passa a explicar cada bônus no próprio painel e na loja, com os números de verdade.

## 2. Contexto
- A 0.21.0 (demanda `pocoes-e-bonus`) criou os bônus de pontos (transmitindo jogo, jogando juntos, sequência de dias) e as poções. O painel abaixo do saldo mostra o que vale agora em texto curto: "Sequência 1 dia", "Transmitindo jogo", "Jogando juntos", "Impulso ×3 · 120 min", "Grupo ×1,5", "Escudo guardado".
- Na loja, "Como ganhar pontos" diz só que dias seguidos "aumentam o ganho a cada dia, até um limite", sem dizer como um dia conta nem quanto rende.
- O usuário viu "Sequência 1 dia", não entendeu e pediu uma explicação clara no app.
- Os números vêm da configuração do servidor (padrões: um dia conta com 10 minutos válidos; +10% por dia seguido a partir do 2º; até +50%; transmitindo jogo +50%; jogando juntos +50%). Hoje o app não recebe esses números.

## 3. Atores
| Ator | Papel |
| --- | --- |
| Membro (e administrador) | Vê o painel abaixo do saldo e a loja; quer entender os bônus. |

## 4. Escopo
**Dentro:**
- Explicação de cada item do painel abaixo do saldo, ao passar o mouse e ao clicar (ou focar pelo teclado).
- Na loja, "Como ganhar pontos" explica a sequência por inteiro e dá o percentual da transmissão e do jogar junto.
- Os números vêm da configuração do servidor.

**Fora (explícito):**
- Mudar as regras ou os números dos bônus e das poções.
- As descrições das poções nos cards da loja (já explicam cada uma).
- O extrato.
- Mostrar a faixa do caos ou o máximo do roubo (continuam escondidos, como na `pocoes-e-bonus`).

## 5. Regras de negócio
| ID | Regra | Origem |
| --- | --- | --- |
| RN-1 | Cada item do painel tem uma explicação curta. Ela aparece ao passar o mouse e também ao clicar ou focar o item pelo teclado; o leitor de tela lê a explicação junto do item. | Usuário, 06/12/2026 (painel); acessibilidade: padrão do app |
| RN-2 | Texto de cada item (com os números da configuração):<br>• **Sequência:** dias seguidos em que você ficou pelo menos {minutos} min na voz com alguém. Do 2º dia seguido em diante, +{pct}% por dia nos pontos de voz, até +{máx}%. Um dia sem os {minutos} min zera. Com 1 dia: o bônus começa amanhã, se você fizer os {minutos} min. Com 2 ou mais: o bônus de hoje.<br>• **Transmitindo jogo:** +{pct}% nos pontos de voz enquanto você transmite a tela com um jogo aberto.<br>• **Jogando juntos:** +{pct}% enquanto alguém do seu canal joga o mesmo jogo que você.<br>• **Impulso:** multiplica os seus pontos de voz; o tempo só corre enquanto você está na voz.<br>• **Grupo:** os pontos de voz de todo mundo no canal de quem comprou rendem mais enquanto estão juntos.<br>• **Escudo guardado:** anula a perda da próxima poção do caos. | Assistente, a partir das regras da `pocoes-e-bonus` |
| RN-3 | Na loja, "Como ganhar pontos" traz a sequência completa (como o dia conta, quanto sobe por dia, o limite e quando zera) e o percentual da transmissão e do jogar junto. | Usuário, 06/12/2026 (loja) |
| RN-4 | Os números são os da configuração do servidor em que a pessoa está; se o administrador muda a configuração, o texto muda junto. | Usuário, 06/12/2026 (números) |
| RN-5 | Servidor que ainda não manda os números: o app explica sem números (como "aumenta a cada dia, até um limite"), nunca com campo vazio. | Padrão do app (compatibilidade) |
| RN-6 | Nenhum texto mostra a faixa da poção do caos nem o máximo da Poção do Larápio. | `pocoes-e-bonus` |

## 6. Requisitos funcionais
| ID | Requisito | Regras |
| --- | --- | --- |
| RF-1 | Cada item do painel abaixo do saldo deve mostrar a sua explicação ao passar o mouse e ao clicar ou focar. | RN-1, RN-2 |
| RF-2 | A seção "Como ganhar pontos" da loja deve explicar a sequência por inteiro e dar os percentuais dos bônus. | RN-3 |
| RF-3 | O servidor deve informar ao app os números dos bônus. | RN-4 |
| RF-4 | Sem os números, o app explica sem eles. | RN-5 |

## 7. Requisitos não funcionais
- **Compatibilidade:** app novo com servidor antigo explica sem números; app antigo com servidor novo continua como hoje.
- **Acessibilidade:** a explicação funciona sem mouse (teclado) e é lida pelo leitor de tela.
- **Layout:** a explicação não empurra o resto da tela e cabe numa janela de 900 px de largura.

## 8. Critérios de aceite
- **CA-1** (RF-1, RN-2) — Dado o painel com "Sequência 1 dia", quando a pessoa passa o mouse no item, então aparece a explicação com os 10 min, o +10% por dia, o limite de +50%, o que zera e que o bônus começa amanhã.
- **CA-2** (RF-1, RN-2) — Dado "Sequência 3 dias +20%", quando a pessoa clica no item, então a explicação diz que o bônus de hoje é +20%.
- **CA-3** (RF-1, RN-2) — Dado cada um dos itens Transmitindo jogo, Jogando juntos, Impulso, Grupo e Escudo guardado, quando a pessoa passa o mouse, então aparece o texto da RN-2 daquele item.
- **CA-4** (RF-1, RN-1) — Dado o teclado, quando a pessoa chega com Tab num item do painel, então a explicação aparece e o leitor de tela a lê.
- **CA-5** (RF-2, RN-3) — Dado a loja aberta, quando a pessoa lê "Como ganhar pontos", então a linha da sequência traz os 10 min, o +10% por dia, o +50% e o que zera, e as linhas de transmissão e de jogar junto trazem o +50%.
- **CA-6** (RF-3, RN-4) — Dado o servidor com a sequência configurada em +5% por dia, quando a pessoa abre a explicação, então o texto diz +5%.
- **CA-7** (RF-4, RN-5) — Dado um servidor sem os números, quando a pessoa abre a explicação e a loja, então os textos aparecem sem números e sem campo vazio.
- **CA-8** (RN-6) — Dado qualquer explicação, então nenhuma mostra a faixa do caos nem o máximo do roubo.

## 9. Impacto em consumidores
- **Servidor:** passa a mandar os números dos bônus ao app (campo novo e opcional). O app antigo ignora.
- **VM:** os números só aparecem depois de atualizar o servidor; antes disso o app novo explica sem números.
- **Notas da versão:** uma linha sobre as explicações, sem números (regra das notas).

## 10. Dúvidas em aberto
Nenhuma. Decisões do usuário em 06/12/2026: explicar no painel e na loja; mostrar os números reais da configuração.

> Aprovação: a especificação técnica só começa com esta seção vazia (ou com as dúvidas restantes marcadas como não bloqueantes) e com a aprovação registrada no topo.
