# Poções animadas e aviso de versão nova mais rápido — Especificação funcional

> Demanda: `pocoes-animadas` · Versão 2 · 06/12/2026 · Situação: **aprovada em 06/12/2026**

## 1. Objetivo
Deixar as poções da loja com cara de poção. Cada uma ganha um frasco desenhado com a aparência do próprio nome (a do caos é negra e viscosa, por exemplo). O frasco fica girando como numa vitrine, para a seção chamar atenção e cada poção ser reconhecida de longe.

Na mesma versão, o app passa a perceber mais rápido que saiu versão nova e avisa já enquanto baixa, para ninguém precisar procurar na mão.

## 2. Contexto
- A seção Poções da loja (demanda `pocoes-e-bonus`, versão 0.21.0) mostra cinco cards só com nome, descrição e o botão de comprar. O usuário achou a seção fraca e pediu, olhando para ela, poções animadas, girando e parecidas com o nome. Pediu também um nome melhor para a "Poção roubada".
- A loja já tem uma animação: a estrela do saldo pulsa devagar. As outras animações do app param para quem ativou "reduzir movimento" no sistema.
- A janela "Confirmar compra" e o aviso de resultado (por exemplo, o do caos) são só texto.
- A direção visual fica com o agente de design (`design:designer`), seguindo as descrições da RN-2.
- **Versão nova:** hoje o app confere as releases ao abrir, a cada 1 hora e quando a janela volta da bandeja (no máximo uma vez a cada 10 minutos). Quando acha, baixa em silêncio e só no fim mostra, no canto, "está pronto para instalar".
- Depois da 0.21.0, o usuário procurou na mão em menos de 1 hora (no Windows e no Linux) e achou que a função tinha sido retirada. Ela não foi: a conferência só ainda não tinha acontecido.

## 3. Atores
| Ator | Papel |
| --- | --- |
| Membro (e administrador) | Vê as poções na loja, confirma a compra e vê o resultado; recebe o aviso de versão nova. |

## 4. Escopo
**Dentro:**
- Um frasco desenhado para cada uma das cinco poções (impulso, grupo, caos, escudo, larápio), com cor, líquido e efeito próprios.
- Animação do frasco: giro de vitrine e movimento do líquido.
- Onde aparece: nos cards da seção Poções, maior na janela "Confirmar compra" de uma poção e no aviso de resultado da compra.
- Frasco parado para quem ativou "reduzir movimento" no sistema.
- O nome "Poção roubada" passa a ser "Poção do Larápio".
- Versão nova: conferência a cada 15 minutos, e o aviso do canto aparece já durante o download.

**Fora (explícito):**
- Os indicadores do painel abaixo do saldo continuam só com texto.
- As regras, os preços e o funcionamento das poções não mudam. Dos textos, só muda o nome da RN-8.
- Os itens da loja que não são poções (temas, vales e áudios) ficam como estão.
- Som nas poções.
- Imagens enviadas pelo administrador ou poções novas.
- Instalar a versão nova sem a pessoa pedir. O "Reiniciar e atualizar" continua sendo dela.
- O botão "Procurar atualização" e o "Atualizar o app" continuam como estão.

## 5. Regras de negócio
| ID | Regra | Origem |
| --- | --- | --- |
| RN-1 | Cada poção tem o seu próprio frasco, e ele combina com o nome. Duas poções nunca têm o mesmo frasco com a mesma cor. | Usuário, 06/12/2026 |
| RN-2 | Aparência de cada poção (o designer refina, sem trocar a ideia):<br>• **Impulso:** líquido laranja e amarelo, com bolhas subindo e faíscas.<br>• **Grupo:** verde-água, com várias bolinhas girando juntas.<br>• **Caos:** negra e viscosa, com brilho roxo e gotas grossas e bem visíveis escorrendo.<br>• **Escudo:** azul metálico, com um brilho de escudo passando.<br>• **Larápio:** roxo escuro, com fumaça e uma moeda que some. | Proposta aceita pelo usuário, 06/12/2026 |
| RN-3 | O frasco gira em volta do próprio eixo vertical, como numa vitrine, sempre em pé, nunca de cabeça para baixo. O líquido se mexe por dentro. | Usuário, 06/12/2026 |
| RN-4 | A animação roda o tempo todo, num ritmo calmo: uma volta leva alguns segundos, e o líquido (ondas, bolhas, partículas) se mexe devagar, nada que pisque ou distraia. | Usuário, 06/12/2026 |
| RN-5 | Com "reduzir movimento" ativado no sistema, o frasco aparece parado, de frente e sem efeitos animados, como nas outras animações do app. | Padrão do app |
| RN-6 | O frasco é decoração: o leitor de tela não lê o frasco, e o nome da poção continua em texto. | Padrão do app (acessibilidade) |
| RN-7 | O frasco combina com todos os temas do app (claro, escuro e os comprados na loja) e se vê bem em cada um. | Padrão do app |
| RN-8 | A "Poção roubada" passa a se chamar **"Poção do Larápio"** em todo lugar onde o app mostra o nome dela (loja, confirmação, resultado e extrato). A regra da poção não muda. | Usuário, 06/12/2026 |
| RN-9 | Com o app aberto, a conferência de versão nova acontece a cada 15 minutos. Ao abrir o app e ao voltar da bandeja, continua como hoje. | Usuário, 06/12/2026 |
| RN-10 | Achada a versão nova num app que se atualiza sozinho (Windows, AppImage e .deb), o aviso do canto aparece já no começo do download, com a versão e a indicação de que está baixando. Quando o download termina, o mesmo aviso passa a oferecer "Reiniciar e atualizar". | Usuário, 06/12/2026 |
| RN-11 | O "Depois" do aviso enquanto baixa só esconde esse aviso. Quando a versão termina de baixar, o aviso de instalar aparece de novo. | Padrão do app (o "Depois" vale por versão e situação) |

## 6. Requisitos funcionais
| ID | Requisito | Regras |
| --- | --- | --- |
| RF-1 | Cada card da seção Poções deve mostrar o frasco da poção, animado. | RN-1 a RN-4 |
| RF-2 | A janela "Confirmar compra" de uma poção deve mostrar o frasco dela, maior. | RN-1 a RN-4 |
| RF-3 | O aviso de resultado da compra de uma poção deve mostrar o frasco dela. | RN-1 a RN-4 |
| RF-4 | Com "reduzir movimento" ativado, o frasco aparece parado. | RN-5 |
| RF-5 | O frasco não é anunciado pelo leitor de tela. | RN-6 |
| RF-6 | O app deve mostrar "Poção do Larápio" no lugar de "Poção roubada". | RN-8 |
| RF-7 | O app deve conferir se há versão nova a cada 15 minutos enquanto está aberto. | RN-9 |
| RF-8 | O aviso do canto deve aparecer quando o download da versão nova começa e mudar para "pronto para instalar" quando o download termina. | RN-10, RN-11 |

## 7. Requisitos não funcionais
- **Desempenho:** cinco frascos girando ao mesmo tempo não podem deixar a loja lenta. A animação para quando a loja não está à vista.
- **Leveza:** o app não ganha dependência nova nem imagens pesadas; os frascos são desenhados no próprio app.
- **Rede:** a conferência a cada 15 minutos consulta só o arquivo pequeno da release (`latest.yml`). O download da versão continua acontecendo uma vez só.
- **Compatibilidade:** só o app muda. O servidor e o app antigo não são afetados. Quem está na 0.21.0 ainda recebe a versão nova pelo jeito antigo (até 1 hora); a conferência mais rápida vale a partir dela.

## 8. Critérios de aceite
- **CA-1** (RF-1, RN-1) — Dado a loja aberta com Poções, quando a pessoa vê a seção, então cada um dos cinco cards tem um frasco, e os cinco são diferentes entre si.
- **CA-2** (RF-1, RN-2) — Dado o card da poção do caos, quando aparece, então o frasco é negro, com brilho roxo e líquido viscoso; e cada uma das outras poções segue a aparência da RN-2.
- **CA-3** (RF-1, RN-3, RN-4) — Dado a loja aberta sem "reduzir movimento", quando passam alguns segundos, então os frascos giram como numa vitrine, sempre em pé, e o líquido se mexe.
- **CA-4** (RF-4, RN-5) — Dado "reduzir movimento" ativado no sistema, quando a pessoa abre a loja, então os frascos aparecem parados, de frente.
- **CA-5** (RF-2) — Dado a pessoa clicando em comprar uma poção, quando abre "Confirmar compra", então a janela mostra o frasco daquela poção, maior que no card.
- **CA-6** (RF-3) — Dado a compra da poção do caos concluída, quando aparece o resultado, então o aviso mostra o frasco do caos junto do texto.
- **CA-7** (RF-5, RN-6) — Dado um leitor de tela, quando percorre a seção Poções, então lê o nome, a descrição e o botão de cada poção, e não lê o frasco.
- **CA-8** (RN-7) — Dado cada tema do app, quando a loja abre, então os cinco frascos se veem bem. A conferência é por prints de cada tema.
- **CA-9** (RNF) — Dado a loja aberta com os cinco frascos girando, quando a pessoa rola a página e passa o mouse nos cards, então nada trava nem engasga.
- **CA-10** (Fora) — Dado um tema, vale ou áudio na loja, quando a seção aparece, então continua igual à de hoje.
- **CA-11** (RF-6, RN-8) — Dado a loja aberta, quando a pessoa vê a seção Poções, então a quinta poção se chama "Poção do Larápio", e a confirmação e o extrato da compra usam esse nome.
- **CA-12** (RF-7, RN-9) — Dado o app aberto há mais de 15 minutos sem achar versão nova, quando sai uma release, então em até 15 minutos o app confere e acha.
- **CA-13** (RF-8, RN-10) — Dado o app no Windows, no AppImage ou no .deb, quando acha a versão nova, então o aviso do canto aparece na hora, com a versão e "baixando", sem botão de instalar; quando o download termina, o aviso passa a mostrar "está pronto para instalar" e "Reiniciar e atualizar".
- **CA-14** (RF-8, RN-11) — Dado o aviso "baixando" fechado com "Depois", quando o download termina, então o aviso "pronto para instalar" aparece.
- **CA-15** (RF-8) — Dado um pacote que não se atualiza sozinho, quando acha a versão nova, então continua como hoje: aviso "está disponível" com "Baixar a versão nova".

## 9. Impacto em consumidores
- Só o app (`client`) e o nome no `shared` mudam. O identificador interno continua `roubada`, então servidor, banco e contratos ficam como estão. O app antigo continua mostrando "Poção roubada" até atualizar.
- A nova versão do app leva as notas de novidades, com uma linha sobre as poções animadas e outra sobre o aviso de versão nova.

## 10. Dúvidas em aberto
Nenhuma. Respostas do usuário em 06/12/2026:
- giro de vitrine;
- frasco na loja, na confirmação e no resultado;
- animação sempre ligada e devagar, parada com "reduzir movimento";
- a aparência proposta serve;
- "roubada" passa a ser "Poção do Larápio";
- versão nova: conferir a cada 15 minutos e avisar já durante o download, na mesma versão das poções.

Prévia em GIF aprovada pelo usuário em 06/12/2026 (`prototipo/gifs/`), com dois ajustes: engrossar as gotas do caos e deixar o líquido mais lento.

> Aprovação: a especificação técnica só começa com esta seção vazia (ou com as dúvidas restantes marcadas como não bloqueantes) e com a aprovação registrada no topo.
