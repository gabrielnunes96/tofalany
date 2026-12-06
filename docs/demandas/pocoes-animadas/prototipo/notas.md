# Poções animadas: direção visual dos frascos

Protótipo: `pocoes.html`, que abre direto no navegador e não depende de nada externo.

## Direção
Os frascos são de vidro de alquimista com volume: um contorno de duas camadas (traço escuro por fora e claro por dentro, para aparecerem em fundo escuro e em fundo claro), reflexo de luz à esquerda e líquido com sombreado lateral. Cada poção tem uma silhueta própria, e a cor reforça o nome. O movimento é de vitrine e calmo. A luz fica fixa e o que dá a sensação de giro são as marcas gravadas no vidro, que dão a volta no eixo vertical (x = R·sen θ, largura = cos θ) e somem atrás do frasco.

## Ciclo
- O ciclo comum é de **8 s**, e uma volta do frasco dura 8 s. As ondas levam 8 s, e nada no frasco leva menos de 4 s (ajuste do usuário: ritmo calmo). Todas as durações são 8 s ou 4 s, então o GIF de 8 s fecha o laço sem salto.
- As curvas são `linear` no giro e nas ondas (movimento contínuo), `ease-in-out` no que respira (brilho, gosma, moeda) e `ease-out` nas partículas.
- Com movimento reduzido, a regra `.frasco * { animation: none }` deixa o frasco parado e de frente. As partículas (bolhas, faíscas, fumaça, pingos) já começam invisíveis e as marcas do verso também. O que fica é o frasco, o líquido, a marca da frente, a moeda e uma gota do caos (as outras três escondidas, senão ficariam empilhadas).

## Poções
| Poção | Formato | Líquido | Efeitos (duração) | Marca no vidro |
| --- | --- | --- | --- | --- |
| Impulso | Erlenmeyer (cone, lembra um foguete), rolha laranja | `#ffe066` → `#ffb020` → `#ff7a1a` → `#e2401c` | ondas (8 s), bolhas subindo (4 s e 8 s), faíscas na rolha e no líquido (4 s), brilho interno pulsando (4 s) | raio na frente, graduação atrás |
| Grupo | balão de fundo redondo, tampa de vidro em bola | `#8ff7e0` → `#2fd9b9` → `#13a3a0` → `#0a6676` | roda de 5 bolinhas girando juntas (8 s por volta) que respiram (4 s), ondas (8 s) | três argolas entrelaçadas |
| Caos | pote bojudo de boca larga, sem rolha, com a gosma transbordando | `#3a1763` → `#110820` → `#040208`, brilho `#a855ff` | onda lenta e larga (8 s), coroa de gosma inchando (8 s), 4 gotas grossas em gota de lágrima (contorno `#c9a0ff` de 1,5 e filete e ponto de brilho `#f3e8ff`) por fora do gargalo, a 90° uma da outra e em fases diferentes, que escorrem e pingam (8 s), com sempre alguma de frente, filetes por dentro do vidro, bolha que estoura (8 s), brilho roxo no fundo (4 s) | lampejo roxo dentro da gosma |
| Escudo | frasco chato em forma de escudo, tampa de rosca prateada | `#d4e6ff` → `#86b6ff` → `#3f7ee8` → `#1d4fb8` → `#0f2d73`, com faixas de metal escovado | o corpo estreita de lado no giro (escala \|cos θ\|, com mínimo de 0,2 de espessura), brilho diagonal passando (4 s), ondas (8 s) | brasão de escudo com chevron, só visível de frente |
| Larápio | saco de moedas de vidro, boca aberta, cordão dourado `#e0aa3e` | `#8d52d6` → `#5b1f8f` → `#3b0f5c` → `#1c0630` | fumaça lilás saindo (4 s, 3 baforadas), moeda dourada com a estrela da loja que aparece, gira (4 s) e some num estalo (8 s), ondas (8 s) | máscara de ladrão |

A sombra de chão de cada frasco usa a cor da poção (neon sobre fundo escuro) com uma elipse preta por cima (para o fundo claro).

## Para o componente React
- Cada poção vira um `<svg class="frasco frasco-<id>" aria-hidden="true" focusable="false">`. Os ids de `clipPath` e dos gradientes precisam ser únicos por instância (`useId`), porque o protótipo repete ids só na fileira de conferência.
- Uma animação CSS não pode ir num elemento que já tem o atributo `transform`, porque o CSS sobrescreve o atributo. Por isso a posição fica num `<g transform>` de fora e a animação num `<g>` de dentro.
- Variáveis usadas por elemento: `--r` (raio do giro), `--onda` (comprimento de onda), `--sobe` (altura das bolhas) e `--dx` (deriva da fumaça).
- Desempenho: são cerca de 30 animações por frasco, em transform e opacity, sem blur. Pause quando a loja sai da tela (IntersectionObserver colocando `animation-play-state: paused` no `.frasco`).
