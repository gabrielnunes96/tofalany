# Poções e bônus de pontos — Especificação funcional

> Demanda: `pocoes-e-bonus` · Versão 3 · 06/12/2026 · Situação: **aprovada em 06/12/2026**

## 1. Objetivo
Deixar o jogo dos pontos mais disputado ("tryhard"): além de ganhar por tempo em voz, a pessoa ganha mais quando transmite o jogo que está jogando, quando joga junto com os amigos e quando entra todo dia, e pode comprar na loja poções que aumentam o ganho, apostam o saldo ou roubam pontos de quem está no canal.

## 2. Contexto
- Hoje (`pontos-e-loja`) a pessoa ganha `PONTOS_POR_MINUTO` (3 na VM) por minuto completo em voz, sem surdo e com mais alguém no canal (o ToOuvini não conta). O saldo é um só por conta, nunca negativo, e o extrato lista ganhos (uma linha por sessão de voz) e compras.
- A loja vende temas, vales de transmissão e áudios, com preços na configuração do servidor. O administrador da instalação tem tudo liberado e não compra.
- A atividade (jogo da Steam, música do Spotify) só chega ao servidor se a pessoa ligar "Mostrar o jogo que estou jogando" em Configurações → Atividade, que vem desligado. Quem está invisível não mostra a atividade aos outros, mas o servidor continua recebendo.
- O servidor já sabe quem está transmitindo a tela e em qual canal.
- Escala de hoje: um tema custa 600 pontos, cerca de 3 h 20 min de voz.

## 3. Atores
| Ator | Papel |
| --- | --- |
| Membro | Ganha pontos com bônus, compra e usa poções, vê o resultado e o extrato. |
| Administrador da instalação | Igual ao membro nesta demanda: ganha bônus e compra poções com pontos. |
| Vítima do roubo | Alguém no mesmo canal de voz que perde pontos para a poção roubada e é avisado. |
| Servidor do ToFalany | Calcula bônus e multiplicadores, sorteia valores, guarda poções ativas, limites diários e escudos. |

## 4. Escopo
**Dentro:**
- Bônus de transmissão: transmitir a tela com um jogo detectado.
- Aviso ao transmitir sem jogo detectado, com botão para Configurações → Atividade.
- Bônus "jogando juntos": duas ou mais pessoas no canal com o mesmo jogo.
- Sequência diária: dias seguidos com tempo em voz dão bônus crescente, com teto.
- Poções na loja: impulso, grupo, caos, escudo e roubada.
- Indicação, no app, dos bônus e poções ativos e do tempo restante de cada poção.
- Extrato com as novas movimentações (resultado do caos, roubo feito e sofrido).
- Novidades da versão explicando bônus e poções.

**Fora (explícito):**
- Bônus por câmera ligada (é injusto com quem não tem webcam; decisão do usuário).
- Mostrar a faixa de sorteio da poção do caos ou da roubada ao usuário.
- Ranking ou placar público de pontos.
- Comprar pontos com dinheiro e presentear poções.
- Proteção contra roubo (o escudo vale só para a poção do caos).
- Detectar jogo por outra fonte além da atividade que já existe.

## 5. Regras de negócio
| ID | Regra | Origem |
| --- | --- | --- |
| RN-1 | Todos os bônus e poções só valem sobre minutos que já são válidos pela regra atual (em voz, sem surdo, com mais alguém no canal). Fora disso não há ganho, com ou sem bônus. | Assistente (decorre de `pontos-e-loja` RN-1) |
| RN-2 | **Bônus de transmissão:** um minuto em que a pessoa transmitiu a tela no canal em que está, com um jogo detectado na atividade dela durante o minuto inteiro, recebe +50% sobre o ganho base. | Usuário, 06/12 (percentual: assistente) |
| RN-3 | Jogo detectado = a atividade que o servidor recebe da conta traz um jogo. Só existe se a pessoa ligou "Mostrar o jogo que estou jogando". Estar invisível não tira o bônus. Câmera não dá bônus. | Usuário, 06/12 |
| RN-4 | **Aviso de transmissão sem bônus:** ao transmitir sem jogo detectado, o app mostra um aviso. Se a opção "Mostrar o jogo que estou jogando" estiver desligada, o aviso diz que é preciso ligá-la para ganhar o bônus e tem o botão **Abrir configurações**, que abre Configurações direto na seção Atividade. Se a opção estiver ligada mas nenhum jogo for detectado, o aviso diz que o bônus vale só jogando, sem botão. O aviso some quando o jogo passa a ser detectado. | Usuário, 06/12 ("lembra de fazer isso") |
| RN-5 | **Jogando juntos:** um minuto em que a pessoa e pelo menos mais uma pessoa do mesmo canal tiveram o mesmo jogo detectado durante o minuto inteiro recebe +50% sobre o ganho base, para cada uma delas. Não precisa transmitir. | Assistente; aceita pelo usuário, 06/12 |
| RN-6 | **Sequência diária:** um dia conta para a sequência quando a pessoa tem pelo menos 10 minutos válidos nele. Cada dia seguido depois do primeiro soma +10% sobre o ganho base, até +50% (do 6º dia seguido em diante). Um dia sem os 10 minutos zera a sequência. | Assistente; aceita pelo usuário, 06/12 |
| RN-7 | O dia, para a sequência e para os limites diários, vai de 00:00 a 23:59 no horário de Brasília. | Assistente |
| RN-8 | **Como se somam:** ganho do minuto = ganho base × (1 + soma dos bônus de RN-2, RN-5 e RN-6) × multiplicador da poção ativa (RN-9/RN-10, ou 1 sem poção). Frações de ponto não se perdem: acumulam e entram no saldo quando completam um ponto. | Assistente |
| RN-9 | **Poção de impulso:** multiplica o ganho por 3 durante 120 minutos válidos da própria pessoa. O tempo só corre em minuto válido: sair da voz pausa a poção. Comprar outra com uma ativa soma mais 120 minutos. | Usuário, 06/12 (×3 e preço 600: usuário, v3; 120 min: assistente) |
| RN-10 | **Poção de grupo:** multiplica por 1,5 o ganho de todos que estão no mesmo canal de voz que o comprador, incluindo ele, durante 120 minutos válidos do comprador. Quem sai do canal perde o efeito; quem entra passa a ter. Comprar outra com uma ativa soma mais 120 minutos. | Assistente; aceita pelo usuário, 06/12 |
| RN-11 | Os multiplicadores de poção não se multiplicam entre si: se a pessoa estiver sob impulso e sob uma ou mais poções de grupo, vale o maior multiplicador. O tempo de cada poção continua correndo mesmo quando outra prevalece. | Assistente |
| RN-12 | **Poção do caos (v2: faixa de ±2.000, D-1):** ao ser comprada, soma ao saldo um valor inteiro sorteado com chance igual entre −2.000 e +2.000. O saldo nunca fica negativo: se o sorteio passar do saldo, ele zera. A faixa não aparece em lugar nenhum do app; a pessoa vê só o resultado. | Usuário, 06/12 |
| RN-13 | O preço da poção do caos é descontado antes do sorteio, e o sorteio vale sobre o saldo já descontado. | Assistente |
| RN-14 | Cada conta compra no máximo **1 poção do caos por dia** (RN-7). A segunda compra no mesmo dia é recusada sem cobrar. | Usuário, 06/12 |
| RN-15 | **Escudo:** se a pessoa tiver um escudo quando comprar a poção do caos, um resultado negativo vira 0. O escudo é gasto nessa poção do caos, com resultado positivo ou negativo. A pessoa tem no máximo 1 escudo guardado; comprar outro com um guardado é recusado sem cobrar. O escudo não vence. | Assistente; aceita pelo usuário, 06/12 |
| RN-16 | **Poção roubada:** ao ser comprada, sorteia uma pessoa entre as que estão no mesmo canal de voz do comprador (nunca o ToOuvini nem o próprio comprador) e passa para o comprador um valor inteiro sorteado entre 0 e 500, limitado ao saldo da vítima. A faixa não aparece no app. | Assistente; aceita pelo usuário, 06/12 |
| RN-17 | A poção roubada só pode ser comprada por quem está em voz com pelo menos mais uma pessoa no canal; sem isso, a compra é recusada sem cobrar. Cada conta compra no máximo 1 poção roubada por dia (RN-7). | Assistente |
| RN-18 | A vítima recebe um aviso no app com quem roubou e quanto: o ladrão nunca fica anônimo. O roubo aparece no extrato dos dois. | Usuário, 06/12 (D-3) |
| RN-19 | Preços iniciais (v2, D-2): impulso 600, grupo 600, caos 800, escudo 500, roubada 400. Preços, percentuais, multiplicadores, durações, faixas de sorteio e limites diários ficam na configuração do servidor, para ajustar sem nova versão do app. | Assistente |
| RN-20 | O administrador da instalação compra poções e escudo com pontos, como qualquer pessoa. "Tudo liberado" continua valendo só para temas, vales e áudios. | Assistente |
| RN-21 | Poções não têm devolução. Poção ativa não vence por data: só acaba quando seus minutos válidos acabam. | Assistente (segue `pontos-e-loja` RN-13) |

## 6. Requisitos funcionais
| ID | Requisito | Regras |
| --- | --- | --- |
| RF-1 | O servidor deve aplicar a cada minuto válido os bônus de transmissão, de jogando juntos e de sequência diária, e o multiplicador da poção ativa, creditando o resultado. | RN-1, RN-2, RN-3, RN-5, RN-6, RN-7, RN-8, RN-11 |
| RF-2 | O app deve mostrar o aviso de transmissão sem bônus, com o botão que abre Configurações → Atividade quando a opção de mostrar o jogo estiver desligada. | RN-4 |
| RF-3 | A loja deve ter a seção **Poções**, com impulso, grupo, caos, escudo e roubada: nome, descrição curta sem números de faixa, preço e confirmação de compra. Itens bloqueados pelo limite diário ou pelo escudo já guardado aparecem desligados, com o motivo. | RN-12, RN-14, RN-15, RN-17, RN-19, RN-20 |
| RF-4 | Ao comprar a poção do caos, o app deve mostrar o resultado (por exemplo "+2.340 pontos" ou "−1.870 pontos", e "o escudo te protegeu" quando for o caso) e o saldo novo. | RN-12, RN-13, RN-15 |
| RF-5 | Ao comprar a poção roubada, o app deve mostrar quem foi roubado e quanto; a vítima recebe o aviso de RN-18. | RN-16, RN-17, RN-18 |
| RF-6 | O app deve mostrar no painel do usuário os bônus e a poção ativos agora (por exemplo "Impulso ×3 · 42 min", "Grupo ×1,5", "Transmitindo jogo +50%", "Sequência 4 dias +30%") e se a pessoa tem escudo guardado. | RN-2, RN-5, RN-6, RN-9, RN-10, RN-15 |
| RF-7 | O extrato deve mostrar as compras de poção, o resultado do caos, o roubo feito (ganho) e o sofrido (perda). Os ganhos com bônus continuam na linha da sessão de voz. | RN-12, RN-16, RN-18 |
| RF-8 | A janela de novidades da versão deve explicar bônus e poções, sem informar faixas de sorteio. | RN-12, RN-16 |

## 7. Requisitos não funcionais
- **Tudo no servidor.** Bônus, sorteios, limites e escudo são decididos pelo servidor. O app só mostra. Um app alterado não consegue escolher o resultado do sorteio nem fingir transmissão: o servidor usa o que já sabe (transmissões ativas, atividade recebida, presença em voz).
- **Sorteio justo.** Os valores são sorteados com um gerador seguro (não previsível pelo app).
- **Compra atômica.** Desconto, sorteio, escudo, limite diário e transferência do roubo acontecem juntos: duas compras simultâneas não passam do limite diário nem deixam saldo negativo, nem da vítima.
- **Sem perda por queda.** Reinício do servidor perde no máximo o minuto em andamento; poções ativas, minutos restantes, escudo, sequência e limites diários sobrevivem.
- **Compatibilidade.** Apps antigos continuam ganhando pontos (com os bônus, que são do servidor), mas não veem as poções nem o aviso. O resultado de um roubo sofrido aparece no extrato quando atualizarem.
- **Desempenho.** O cálculo por minuto não pode pesar na VM (Oracle Always Free) com o grupo inteiro em voz.

## 8. Critérios de aceite
Ganho base nos exemplos: 3 pontos por minuto.

- **CA-1** (RF-1, RN-2) — Dado Ana e Beto em voz, Ana transmitindo a tela com o jogo "Hades" detectado, quando passam 10 minutos, então Ana ganha 45 pontos e Beto, 30.
- **CA-2** (RF-1, RN-3) — Dado Ana transmitindo a tela com "Mostrar o jogo que estou jogando" desligado, quando passam 10 minutos com Beto no canal, então Ana ganha 30 pontos (sem bônus).
- **CA-3** (RF-1, RN-3) — Dado Ana transmitindo com o jogo detectado e status invisível, quando passam 10 minutos com Beto no canal, então Ana ganha 45 pontos.
- **CA-4** (RF-1) — Dado Ana com a câmera ligada e sem transmitir, quando passam 10 minutos com Beto no canal, então Ana ganha 30 pontos.
- **CA-5** (RF-2, RN-4) — Dado a opção de mostrar o jogo desligada, quando Ana começa a transmitir, então aparece o aviso com o botão "Abrir configurações"; ao clicar, Configurações abre na seção Atividade.
- **CA-6** (RF-2, RN-4) — Dado a opção ligada e nenhum jogo aberto, quando Ana transmite, então aparece o aviso de que o bônus vale só jogando, sem botão; quando o jogo é detectado, o aviso some.
- **CA-7** (RF-1, RN-5) — Dado Ana e Beto no mesmo canal com "Hades" detectado nos dois, sem transmitir, quando passam 10 minutos, então cada um ganha 45 pontos.
- **CA-8** (RF-1, RN-5) — Dado Ana com "Hades" e Beto com "Dota 2" no mesmo canal, quando passam 10 minutos, então cada um ganha 30 pontos.
- **CA-9** (RF-1, RN-2, RN-5, RN-8) — Dado Ana transmitindo "Hades" e Beto também com "Hades" detectado, quando passam 10 minutos, então Ana ganha 60 pontos (+50% +50%) e Beto 45.
- **CA-10** (RF-1, RN-6) — Dado Ana com 10 minutos válidos em cada um dos últimos 3 dias (hoje é o 4º seguido), quando ela passa 10 minutos válidos hoje, então ganha 39 pontos (+30%).
- **CA-11** (RN-6) — Dado Ana com 8 dias seguidos, quando passa 10 minutos válidos, então ganha 45 pontos (teto de +50%).
- **CA-12** (RN-6, RN-7) — Dado Ana com sequência de 5 dias e um dia com só 9 minutos válidos, quando ela volta no dia seguinte, então a sequência recomeçou e ela ganha sem o bônus de sequência.
- **CA-13** (RF-1, RN-8) — Dado um minuto que vale 4,5 pontos, quando passam 2 minutos, então o saldo sobe 9; com 1 minuto só, sobe 4 e o 0,5 fica guardado para o próximo.
- **CA-14** (RN-9) — Dado Ana com a poção de impulso, quando passa 60 minutos válidos, sai da voz por 1 hora e volta por mais 60 minutos válidos, então os 120 minutos rendem o triplo e a poção acaba depois deles.
- **CA-15** (RN-9) — Dado Ana com impulso e 20 minutos restantes, quando compra outro impulso, então passa a ter 140 minutos.
- **CA-16** (RN-10) — Dado Ana, Beto e Caio no canal e Ana compra a poção de grupo, quando passam 10 minutos, então cada um ganha 45 pontos; Caio sai e vai para outro canal, e a partir daí ganha sem o ×1,5.
- **CA-17** (RN-11) — Dado Beto com impulso ×3 no canal em que Ana ativou a poção de grupo, quando passam 10 minutos, então Beto ganha 90 pontos (vale o maior multiplicador), e os minutos das duas poções correm.
- **CA-18** (RF-4, RN-12, RN-13) — Dado Ana com 3.800 pontos e a poção do caos por 800, quando compra, então o saldo final fica entre 1.000 e 5.000, o app mostra o resultado e o saldo novo, e nenhum texto do app mostra os limites da faixa.
- **CA-19** (RN-12) — Dado Ana com 1.000 pontos e um sorteio de −1.500 depois do desconto de 800, então o saldo fica 0, e o extrato mostra a perda de 200 (o que ela tinha).
- **CA-20** (RN-12) — Dado 10.000 sorteios do caos num teste do servidor, então todos estão entre −2.000 e +2.000 e o saldo nunca fica negativo.
- **CA-21** (RN-14, RN-7) — Dado Ana que comprou a poção do caos às 10:00, quando tenta outra às 23:50 do mesmo dia, então a compra é recusada e o saldo não muda; às 00:05 do dia seguinte (horário de Brasília), a compra passa.
- **CA-22** (RN-14) — Dado Ana com saldo para duas poções do caos, quando dispara duas compras ao mesmo tempo, então só uma passa.
- **CA-23** (RN-15) — Dado Ana com escudo e um sorteio negativo, quando compra a poção do caos, então o saldo só perde o preço da poção, o app mostra que o escudo protegeu e o escudo some.
- **CA-24** (RN-15) — Dado Ana com escudo e um sorteio positivo, então ela ganha o valor sorteado e o escudo some.
- **CA-25** (RN-15) — Dado Ana com um escudo guardado, quando tenta comprar outro, então a compra é recusada sem cobrar.
- **CA-26** (RF-5, RN-16, RN-18) — Dado Ana, Beto e o ToOuvini no canal, Beto com 300 pontos, quando Ana compra a poção roubada, então a vítima é Beto, o valor está entre 0 e 300, sai do saldo de Beto e entra no de Ana, Beto recebe o aviso, e o extrato dos dois mostra o roubo.
- **CA-27** (RN-17) — Dado Ana sozinha no canal (ou só com o ToOuvini), quando tenta comprar a poção roubada, então a compra é recusada sem cobrar.
- **CA-28** (RN-17) — Dado Ana que já comprou a poção roubada hoje, quando tenta outra, então a compra é recusada sem cobrar.
- **CA-29** (RF-6) — Dado Ana com impulso de 42 minutos, sequência de 4 dias e escudo, quando abre o painel, então vê "Impulso ×3 · 42 min", "Sequência 4 dias +30%" e o escudo.
- **CA-30** (RN-20) — Dado o administrador com 600 pontos, quando compra a poção de impulso, então paga 600, fica com 0 e a poção fica ativa.
- **CA-31** (RN-19) — Dado o preço do caos mudado para 1.000 e a faixa para ±3.000 na configuração do servidor, quando Ana reabre a loja e compra, então paga 1.000 e o sorteio respeita ±3.000, sem atualizar o app.
- **CA-32** (RNF) — Dado Ana com impulso de 30 minutos restantes e sequência de 3 dias, quando o servidor reinicia, então ela continua com 30 minutos (menos o minuto em andamento, no máximo) e com a sequência.
- **CA-33** (RNF) — Dado Ana com um app da versão anterior, transmitindo com o jogo detectado, quando passam 10 minutos com Beto, então ela ganha 45 pontos.
- **CA-34** (RF-8) — Dado um app atualizado para esta versão, quando abre a primeira vez, então a janela de novidades explica bônus e poções sem mostrar faixas de sorteio.

## 9. Impacto em consumidores
- **Funcional `pontos-e-loja`:** muda o "Fora" de lá. Passa a existir movimentação de pontos entre pessoas (poção roubada) e itens que não são temas, vales nem áudios. RN-5 de lá (saldo nunca negativo) continua valendo.
- **Extrato:** ganha novos tipos de movimento. Apps antigos que não conhecem o tipo precisam mostrá-lo de forma genérica, sem quebrar (a técnica confere).
- **Administrador:** passa a gastar pontos na loja pela primeira vez (só em poções).
- **Atividade:** ligar "Mostrar o jogo" passa a valer pontos, então mais gente vai ligar. A privacidade não muda: quem fica invisível continua sem mostrar o jogo aos outros.
- **Banco de dados:** nova versão do banco (poções ativas, escudo, sequência, limites diários, frações acumuladas, novos tipos de movimento).

## 10. Dúvidas em aberto
| # | Dúvida | Para quem | Resposta |
| --- | --- | --- | --- |
| D-1 | A faixa de ±6.000 do caos é grande para a economia de hoje: 6.000 pontos são cerca de 33 h de voz, ou 10 temas. Um sorteio bom compra a loja inteira, e um ruim apaga semanas. Manter ±6.000 ou começar com algo como ±1.500? Como é configuração (RN-19), dá para ajustar depois. Não bloqueante. | Usuário | ±2.000 (usuário, 06/12). RN-12 v2. |
| D-2 | Preços (RN-19), percentuais (+50% transmissão, +50% jogando juntos, +10%/dia até +50% de sequência), multiplicadores (×3 impulso, ×1,5 grupo), duração (60 min), roubo (0 a 500) e o mínimo de 10 min por dia foram propostos pelo assistente. Confirmar ou ajustar. Não bloqueante, são configuração. | Usuário | "Tá muito barato" (06/12). v2: grupo 600 com 120 min; caos 800; escudo 500; roubada 400 (a duração subiu porque, a 3 pontos/min, ×2 por 60 min rendia só +180). v3: impulso ×3 por 600, 120 min (usuário, 06/12): para quem só fica na call rende cerca de +120; transmitindo jogo, +480. Aprovado. |
| D-3 | A vítima do roubo é avisada com o nome de quem roubou (RN-18). Prefere que o ladrão fique anônimo? Não bloqueante. | Usuário | Nada de anonimato (usuário, 06/12). RN-18. |

> Aprovação: a especificação técnica só começa com esta seção vazia (ou com as dúvidas restantes marcadas como não bloqueantes) e com a aprovação registrada no topo.
