# Relatar bugs, sugerir melhorias e áudios — Especificação funcional

> Demanda: `relatar-bugs-e-melhorias` · Versão 2 · 29/12/2026 · Situação: **aprovada em 29/12/2026**

## 1. Objetivo
Dar aos membros um lugar no app para relatar bugs e sugerir melhorias, com pontos como recompensa, e deixar que sugiram áudios para a loja. O administrador confirma ou nega os bugs e aprova ou nega os áudios.

## 2. Contexto
- Hoje os relatos chegam por conversa, sem registro nem recompensa. Pontos só vêm do tempo em voz e das poções.
- **Mudança de 29/12/2026 (depois da 0.25.0, pedida pelo usuário):** "administrador" aqui são só os **donos** da instalação: os nomes de usuário em `DONOS`, na configuração do servidor (pode ter mais de um). Sem `DONOS`, vale o administrador mais antigo do servidor principal. Os outros administradores, do principal ou de outros servidores, relatam e sugerem como qualquer membro e não decidem. Os donos não mandam envios.
- Os administradores do principal continuam cadastrando áudios direto na loja (`audios-na-loja` RN-1).
- Hoje só o administrador da instalação cadastra áudios na loja (`audios-na-loja` RN-1).
- Preços padrão das poções, para calibrar a recompensa: Larápio 400, Escudo 500, Impulso 600, Grupo 600, Caos 800. São os do código; os da VM não foram conferidos. O ganho base em voz é de 1 ponto por minuto, então 800 pontos são cerca de 13h20 de call sem bônus. Áudios: comum 100, raro 300, épico 800, lendário 2.000.

## 3. Atores
| Ator | Papel |
| --- | --- |
| Membro | Relata bugs, sugere melhorias e áudios e acompanha a situação do que enviou. |
| Administrador da instalação | Vê tudo o que foi enviado; confirma ou nega os bugs, aprova ou nega os áudios e escolhe a raridade; mensagem opcional. |

## 4. Escopo
**Dentro:**
- Envio de bug ou melhoria, em texto.
- Lista do administrador, com confirmar e negar para bugs.
- Sugestão de áudio na loja, pendente até o administrador decidir.
- Pop-up para o membro com a resposta do administrador.
- Crédito dos pontos e linha no extrato.

**Fora (explícito):**
- Botão de teste rápido do bug (descartado pelo usuário).
- O membro escolher a raridade do áudio, ou ganhar o áudio de graça.
- Anexar print ou vídeo ao relato.
- Conversa entre membro e administrador dentro do relato.
- Avisar quando a correção ou a melhoria ficar pronta.

## 5. Regras de negócio
| ID | Regra | Origem |
| --- | --- | --- |
| RN-1 | O membro escolhe "Bug" ou "Melhoria" e escreve um texto de 10 a 2.000 caracteres. | Usuário (tipos); assistente (limites) |
| RN-2 | O bug entra como "Em análise" e não dá pontos no envio. | Usuário |
| RN-3 | Bug confirmado credita a recompensa (padrão: 800 pontos) uma única vez. | Usuário |
| RN-4 | Bug negado não dá pontos. | Usuário |
| RN-5 | Ao decidir um bug ou um áudio, o administrador pode escrever uma mensagem de até 500 caracteres. A decisão é definitiva. | Usuário (mensagem ao negar); assistente (o resto) |
| RN-6 | O membro recebe um pop-up com a decisão do bug ou do áudio, os pontos (se houver) e a mensagem. Se estiver com o app fechado, o pop-up aparece na próxima vez que entrar; depois de fechado, não volta. | Usuário (pop-up); assistente (app fechado) |
| RN-7 | Cada melhoria enviada credita a recompensa na hora, sem aprovação (padrão: 50 pontos). | Usuário ("cada melhoria que o jogador sugerir") |
| RN-8 | Cada conta envia no máximo 3 melhorias por dia, de 00:00 a 23:59 no horário de Brasília. Bugs não têm limite diário, mas cada conta tem no máximo 5 em análise ao mesmo tempo; cada decisão libera uma vaga. | Usuário (3 por dia); assistente (5 em análise); dia do grupo de `pocoes-e-bonus` RN-7 |
| RN-9 | As recompensas e os limites da RN-8 e da RN-14 ficam na configuração do servidor. | Padrão do projeto |
| RN-10 | O relato guarda, junto do texto, a versão do app e o sistema operacional, e o formulário avisa isso. | Assistente (ajuda a reproduzir) |
| RN-11 | O membro sugere um áudio na loja com nome e arquivo, nos limites de `audios-na-loja` RN-7 (MP3, OGG ou WAV, até 10 s e 2 MB; nome de 1 a 32 caracteres), e vê o lembrete de licença da RN-13 de lá. O áudio fica pendente: só o autor e o administrador veem e ouvem, e ninguém compra. | Usuário (pendente); assistente (limites) |
| RN-12 | Ao aprovar, o administrador escolhe a raridade, e o áudio passa a ser vendido para todos. O autor não ganha pontos nem o áudio: paga o preço normal. | Usuário |
| RN-13 | Áudio negado não entra na loja, e o arquivo é apagado. | Assistente |
| RN-14 | Cada conta tem no máximo 2 áudios pendentes ao mesmo tempo. | Assistente |

## 6. Requisitos funcionais
| ID | Requisito | Regras |
| --- | --- | --- |
| RF-1 | O app deve permitir enviar um bug ou uma melhoria. | RN-1, RN-2, RN-10 |
| RF-2 | O app deve mostrar ao membro o que ele enviou e a situação de cada bug. | RN-2 |
| RF-3 | O administrador deve ver todos os envios, com os bugs em análise primeiro, e poder confirmar ou negar. | RN-3, RN-4, RN-5 |
| RF-4 | O membro deve receber o pop-up da decisão. | RN-6 |
| RF-5 | O servidor deve creditar as melhorias e aplicar o limite diário. | RN-7, RN-8 |
| RF-6 | O extrato deve mostrar as recompensas de bug e de melhoria. | RN-3, RN-7 |
| RF-7 | O servidor deve ler as recompensas e os limites da configuração. | RN-9 |
| RF-8 | O membro deve poder sugerir um áudio na loja e ver a situação dele. | RN-11, RN-14 |
| RF-9 | O administrador deve ouvir os áudios pendentes e aprovar, com a raridade, ou negar, com a mesma notificação dos bugs. | RN-5, RN-6, RN-12, RN-13 |

## 7. Requisitos não funcionais
- **Segurança:** só o administrador da instalação lê os envios dos outros e decide; a regra vale no servidor.
- **Consistência:** o crédito e a mudança de situação acontecem juntos; dois cliques não pagam duas vezes.
- **Auditoria:** a decisão de cada bug e de cada áudio fica registrada na auditoria.
- **Compatibilidade:** com servidor antigo, o app novo não mostra a opção; o app antigo continua funcionando com o servidor novo.

## 8. Critérios de aceite
- **CA-1** (RF-1) — Dado um membro, quando envia um bug válido, então ele aparece como "Em análise" e o saldo não muda.
- **CA-2** (RF-1) — Dado um texto com menos de 10 ou mais de 2.000 caracteres, quando envia, então o servidor recusa com uma mensagem clara.
- **CA-3** (RF-3, RF-6) — Dado um bug em análise, quando o administrador confirma, então o saldo do autor sobe o valor configurado, o extrato ganha uma linha e o bug fica "Confirmado".
- **CA-4** (RF-3) — Dado um bug já decidido, quando chega outra decisão, então o servidor recusa e o saldo não muda.
- **CA-5** (RF-3, RF-4) — Dado um bug em análise e o autor com o app aberto, quando o administrador nega com uma mensagem, então o autor vê o pop-up com a negativa e a mensagem, e o saldo não muda.
- **CA-6** (RF-4) — Dado o autor com o app fechado na hora da decisão, quando ele entra, então vê o pop-up; depois de fechá-lo e entrar de novo, não vê mais.
- **CA-7** (RF-5, RF-6) — Dado um membro sem melhorias hoje, quando envia uma, então recebe na hora o valor configurado, com linha no extrato.
- **CA-8** (RF-5) — Dado um membro com 3 melhorias hoje, quando envia a quarta, então o servidor recusa, sem pontos; depois da meia-noite de Brasília, ele pode enviar de novo.
- **CA-9** (RF-3) — Dado um membro que não é administrador da instalação, quando tenta listar os envios dos outros ou decidir um bug, então o servidor responde 403.
- **CA-10** (RF-7) — Dadas recompensas e limites diferentes na configuração, então os créditos e os limites seguem esses valores.
- **CA-11** (RF-2) — Dado um membro com envios, quando abre a tela, então vê só os próprios, com a situação de cada bug.
- **CA-12** (RF-1) — Dado um membro com 5 bugs em análise, quando envia outro, então o servidor recusa com uma mensagem clara; depois que um é decidido, ele pode enviar de novo.
- **CA-13** (RF-8) — Dado um áudio pendente, então ele não aparece à venda para ninguém, e só o autor e o administrador o veem.
- **CA-14** (RF-9) — Dado um áudio pendente, quando o administrador aprova como "Raro", então ele entra na loja pelo preço de raro, o autor vê o pop-up, não ganha pontos e só tem o áudio se comprar.
- **CA-15** (RF-9) — Dado um áudio pendente, quando o administrador nega com uma mensagem, então o autor vê o pop-up com ela, o áudio não entra na loja e o arquivo é apagado.
- **CA-16** (RF-8) — Dado um membro com 2 áudios pendentes, quando envia outro, então o servidor recusa.
- **CA-17** (RF-8) — Dado um arquivo que não é áudio ou passa dos limites, quando envia, então o servidor recusa e nada fica guardado.

## 9. Impacto em consumidores
- **Servidor:** tabela nova de envios, tipos novos no extrato e na auditoria, configurações novas. Precisa ser atualizado para o recurso aparecer.
- **App:** formulário, sugestão de áudio na loja, lista do administrador e pop-up (versão nova).
- **Funcional `audios-na-loja`:** a RN-1 de lá muda; o membro passa a sugerir, mas só o administrador põe à venda.
- **Notas da versão:** uma nota curta, sem números.

## 10. Dúvidas em aberto
Nenhuma. Decisões do usuário em 29/12/2026: 800 pontos por bug confirmado; 50 por melhoria; áudio sugerido pelo membro, pendente até o administrador aprovar, com a mesma notificação. Os limites de 5 bugs em análise e 2 áudios pendentes foram propostos pelo assistente e aprovados pelo usuário.

> Aprovação: a especificação técnica só começa com esta seção vazia (ou com as dúvidas restantes marcadas como não bloqueantes) e com a aprovação registrada no topo.
