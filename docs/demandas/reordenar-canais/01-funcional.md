# Reordenar canais — Especificação funcional

> Demanda: `reordenar-canais` · Versão 1 · 04/12/2026 · Situação: **aprovada em 04/12/2026**

## 1. Objetivo
Permitir organizar a ordem das salas de voz e dos canais de texto de um servidor (ex.: levar a sala AFK para o fim da
lista), com a mesma ordem para todos.

## 2. Contexto
- Hoje a ordem é fixa: cada canal novo entra no fim da lista do seu tipo e não há como mudar depois. Num servidor com
  Sala 1, AFK e Sala 2, a AFK fica presa no meio.
- Na barra de canais, o único arrastar que existe é o de pessoas entre salas de voz (mover-e-afk).
- Envolvidos: app (barra de canais) e servidor (guarda a ordem e avisa todos).

## 3. Atores
| Ator | Papel |
| --- | --- |
| Quem pode gerenciar canais | Dono, administradores e cargos com a permissão "Gerenciar canais": muda a ordem. |
| Demais membros | Veem a ordem nova; não conseguem mudá-la. |

## 4. Escopo
**Dentro:**
- Reordenar salas de voz entre si e canais de texto entre si, arrastando ou pelo menu do canal.
- Ordem guardada no servidor e igual para todos; quem estiver com o app aberto vê a mudança na hora.
- Registro na auditoria.

**Fora (explícito):**
- Categorias/pastas de canais.
- Levar um canal de texto para a lista de voz (ou o contrário).
- Ordem pessoal (cada um com a sua).
- Reordenar servidores na coluna da esquerda (já existe, organizar-a-tela).

## 5. Regras de negócio
| ID | Regra | Origem |
| --- | --- | --- |
| RN-1 | Só muda a ordem quem tem "Gerenciar canais" (dono e administradores incluídos); o servidor recusa os demais. | Usuário, 04/12/2026 |
| RN-2 | A ordem é do servidor: vale para todos os membros e todos os computadores. | Usuário, 04/12/2026 |
| RN-3 | Texto e voz são duas listas separadas; mover um canal só muda a posição dentro da lista do seu tipo. | Modelo atual (canais por tipo) |
| RN-4 | A sala AFK se move como qualquer outra e continua sendo a sala AFK. | Demanda original |
| RN-5 | Canal criado depois continua entrando no fim da lista do seu tipo. | Comportamento atual |
| RN-6 | Mover não altera nada além da ordem: quem está na sala continua conectado, mensagens e não lidas ficam como estão. | Implícito |
| RN-7 | Cada mudança de ordem fica na auditoria: quem moveu, qual canal, de que posição para qual. | Padrão do projeto (criar/renomear/remover são auditados) |

## 6. Requisitos funcionais
| ID | Requisito | Regras |
| --- | --- | --- |
| RF-1 | Arrastar um canal na barra e soltá-lo antes ou depois de outro da mesma lista, com uma marca mostrando onde vai cair. | RN-1, RN-3 |
| RF-2 | No menu do canal (clique direito ou teclado), "Mover para cima" e "Mover para baixo"; o primeiro não tem "para cima" e o último não tem "para baixo". | RN-1, RN-3 |
| RF-3 | Sem a permissão, o canal não é arrastável e as opções de mover não aparecem. | RN-1 |
| RF-4 | A nova ordem aparece para todos que estão com o servidor aberto, sem recarregar, e continua igual ao reabrir o app. | RN-2 |
| RF-5 | Arrastar pessoas entre salas de voz continua funcionando como antes. | RN-6 |
| RF-6 | A auditoria mostra "canal movido" com o nome do canal e a posição anterior e a nova. | RN-7 |

## 7. Requisitos não funcionais
- Tempo real: a ordem nova chega aos outros apps em até 2 s (mesmo caminho dos eventos de canal criado/renomeado).
- Segurança: a permissão é conferida no servidor, não só escondida no app; canal de outro servidor é tratado como inexistente.
- Compatibilidade: app antigo conectado a servidor novo continua mostrando a lista (sem reordenar); servidor antigo com
  app novo: as opções de mover não aparecem ou falham com aviso, sem quebrar a barra.
- Acessibilidade: tudo o que o arrastar faz também se faz pelo teclado (menu, RF-2).

## 8. Critérios de aceite
- **CA-1** (RF-1, RN-4) — Dado um servidor com as salas Sala 1, AFK e Sala 2 nessa ordem e o dono com o app aberto,
  quando ele arrasta a AFK para depois da Sala 2, então a lista fica Sala 1, Sala 2, AFK e a AFK continua marcada como sala de AFK.
- **CA-2** (RF-4, RN-2) — Dado a ana com o mesmo servidor aberto, quando o dono reordena (CA-1), então a barra da ana
  mostra Sala 1, Sala 2, AFK sem recarregar; ao fechar e abrir o app, a ordem continua essa.
- **CA-3** (RF-2) — Dado o canal de texto do meio de três, quando o dono escolhe "Mover para cima" no menu, então ele
  passa a ser o primeiro; no primeiro canal não existe "Mover para cima" e no último não existe "Mover para baixo".
- **CA-4** (RF-3, RN-1) — Dado a ana sem "Gerenciar canais", então os canais não são arrastáveis e o menu não tem as
  opções de mover; e se o pedido de mover chegar ao servidor mesmo assim, ele responde "sem permissão" e a ordem não muda.
- **CA-5** (RF-3, RN-1) — Dado a ana com um cargo que tem "Gerenciar canais", quando ela move um canal, então funciona (CA-1).
- **CA-6** (RN-3) — Dado um pedido para colocar um canal de voz entre canais de texto (ou um canal de outro servidor),
  então o servidor recusa e nenhuma ordem muda.
- **CA-7** (RN-6, RF-5) — Dado a ana conectada na AFK, quando o dono move a AFK, então ela continua conectada na mesma
  sala; e arrastar uma pessoa de uma sala para outra continua movendo a pessoa (não o canal).
- **CA-8** (RN-5) — Dado a lista reordenada, quando alguém cria uma sala nova, então ela aparece no fim da lista de voz.
- **CA-9** (RF-6, RN-7) — Dado que o dono moveu a AFK da posição 2 para a 3, então a auditoria tem "canal movido",
  autor dono, canal AFK, de 2 para 3.

## 9. Impacto em consumidores
- App desktop: barra de canais (arrastar e menu). App no celular (demanda `celular`, suspensa): só exibe a ordem, que já
  vem do servidor — nada a alinhar agora.
- Tela de auditoria: um tipo de evento novo para exibir.

## 10. Dúvidas em aberto
| # | Dúvida | Para quem | Resposta |
| --- | --- | --- | --- |
| — | Nenhuma: quem pode, alcance e menu decididos pelo usuário em 04/12/2026. | | |
