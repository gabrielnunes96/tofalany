# Poções e bônus de pontos — Especificação técnica

> Demanda: `pocoes-e-bonus` · Base: funcional v3 (aprovada em 06/12/2026) · 06/12/2026 · Situação: **aprovada em 06/12/2026**

## 1. Visão da solução

O contador de minutos (`server/src/realtime/pontos.ts`) continua sendo o único lugar que credita pontos de voz. Hoje ele credita só os minutos completos de cada trecho válido, com uma taxa fixa. Passa a guardar também os bônus do minuto em andamento: a interseção do que valeu durante o minuto inteiro (transmissão com jogo, jogando juntos). E passa a ser chamado também quando muda a atividade ou a transmissão, não só quando muda a voz e no tique de 15 s.

O crédito (`dominio/loja.ts creditar`) recebe minutos e bônus em vez de pontos. Ele aplica a sequência diária e o multiplicador da poção ativa, consome os minutos da poção, acumula a fração em milésimos e grava o saldo inteiro, tudo numa transação.

A compra de poção ganha uma rota própria (`POST /api/loja/pocao`) com uma transação que cobre limite diário, débito, sorteio (`crypto.randomInt`), escudo e roubo. A vítima do roubo recebe o evento `pontos:roubado`.

No app, entram a seção **Poções** na loja, o resultado do caos e do roubo, os bônus ativos no painel e o aviso de transmissão sem jogo, que leva a Configurações → Atividade.

```text
voz.aoMudar ─────────────┐
tela.aoMudar (novo) ─────┼──> pontos.atualizar() ── bonusDoMomento(participantes + jogo + transmitindo)
definirAtividade (novo) ─┘        ^ tique 15 s       │  trecho: { inicio, movimentoId, estado, doMinuto }
                                                     ▼
                      dominio/loja.ts creditar(u, { minutos, bonusPct }, ctx) [transação]
                        ├─ sequência (dia em America/Sao_Paulo) → +10%/dia até +50%
                        ├─ multiplicador = max(impulso ×3, grupo ×1,5 no canal, 1)
                        ├─ pocoes_ativas: consome os minutos do dono
                        ├─ pontos_saldos: saldo += floor((fração + ganho‰) / 1000); fração = resto
                        └─ pontos_movimentos: linha de ganho da sessão
                                                     │
                     io.to(usuario:<id>) 'loja:estado' (com pocoes, escudo, sequencia, bonusAgora, jogoDetectado)

app (TelaLoja › Poções) ── POST /api/loja/pocao {tipo} ──> comprarPocao() [transação imediata]
                              ├─ limite diário (extrato do dia) → débito → sorteio/escudo/roubo
                              ├─ pontos_movimentos: compra + caos | roubo (dois lados)
                              └─ 'loja:estado' (comprador e vítima) + 'pontos:roubado' (vítima)
```

## 2. Componentes afetados

| Projeto | Stack | O que muda | Arquivos-chave (existentes) |
| --- | --- | --- | --- |
| shared | TS | Tipos de poção, DTOs com campos opcionais, evento `pontos:roubado`, códigos de erro, `recursos.pocoes`, novidades | `shared/src/loja.ts:44-101`; `shared/src/protocolo.ts:168` (CodigoErro), `:402` (AtividadeDto), `:809-812` (EventosServidor); `shared/src/novidades.ts:11-12` |
| server | Node/Fastify/SQLite | Migração 027; contador com bônus por interseção; crédito com sequência, poção e fração; compra de poção; gatilhos de atividade e tela; config; módulo de dia | `server/src/realtime/pontos.ts:7-77`; `server/src/realtime/tempo-real.ts:70-107,179-187,311-320,412-414,522-524,545-548`; `server/src/realtime/tela.ts:23,71,80,104`; `server/src/realtime/voz.ts:152-153`; `server/src/dominio/loja.ts:33-74,83-84,135-153`; `server/src/dominio/usuarios.ts:29-34` (`soData`); `server/src/routes/loja.ts:29-66`; `server/src/config.ts:64,133-152`; `server/src/db/migracoes.ts:220-252` e fim |
| client | Electron/React | Seção Poções, resultado do caos/roubo, aviso de roubo, bônus no painel, aviso de transmissão sem jogo, extrato com tipos novos | `client/src/renderer/telas/TelaLoja.tsx:55-62,180,204,252-436`; `client/src/renderer/telas/TelaPrincipal.tsx:336,446,778-794,824-825,1263,1448,2448-2453,2797-2801`; `client/src/renderer/estado/loja.ts:93-95,242,269-324`; `client/src/renderer/servicos/tempo-real.ts:230`; `client/src/renderer/componentes/AvisoVoz.tsx` (padrão) |
| deploy | Docker | Variáveis novas documentadas | `deploy/exemplo.env` |

## 3. Contratos

| Contrato | Antes | Depois | Compatibilidade |
| --- | --- | --- | --- |
| `POST /api/loja/pocao` (daConta, limitador da loja) | — | corpo `{ tipo: TipoPocao }` (`'impulso' \| 'grupo' \| 'caos' \| 'escudo' \| 'roubada'`, JSON schema com `additionalProperties: false`) → `{ estado: LojaEstadoDto; resultado?: ResultadoPocaoDto }`; erros `saldo_insuficiente` (409), `item_invalido` (400), `limite_diario` (409), `escudo_guardado` (409), `sem_vitima` (409) | Nova. Aceita o administrador (RN-20). |
| `ResultadoPocaoDto` (novo, `shared/src/loja.ts`) | — | `{ valor: number; escudoProtegeu?: true; vitima?: { id: number; nome: string } }`. `valor` é o que mudou no saldo depois do preço: caos ±, roubo +, nas outras ausente | Novo. Nunca traz a faixa do sorteio (RN-12). |
| `LojaEstadoDto` (`shared/src/loja.ts:67-74`) | `saldo, temas, vales, tudoLiberado, audiosIds?` | + `pocoes?: { tipo: 'impulso' \| 'grupo'; multiplicador: number; minutosRestantes?: number; deId?: number }[]` (a de grupo de outra pessoa vem com `deId` e sem minutos); `escudo?: boolean`; `sequencia?: { dias: number; bonusPct: number }`; `bonusAgora?: { transmissao: boolean; juntos: boolean }`; `jogoDetectado?: boolean`; `bloqueiosHoje?: { caos?: true; roubada?: true }` | Campos opcionais: o app antigo ignora. `tudoLiberado` continua valendo só para tema, vale e áudio. |
| `CatalogoLojaDto.precos` / `PrecosLoja` (`shared/src/loja.ts:76-90`) | tema, vales, audios? | + `pocoes?: Record<TipoPocao, number>` | Opcional, como `audios?`. |
| `MovimentoDto` (`shared/src/loja.ts:93-101`) | `tipo: 'ganho' \| 'compra'` | `tipo: 'ganho' \| 'compra' \| 'caos' \| 'roubo'`; + `nomeOutraPessoa?: string`; `escudo?: true`. Compra de poção: `tipo 'compra'`, `item 'pocao:<tipo>'` | App antigo mostra tipo desconhecido como "Compra" com o sinal certo (`TelaLoja.tsx:61`) — ver R-6. |
| Evento `pontos:roubado` (`EventosServidor`) | — | `({ deId: number; deNome: string; valor: number }) => void`, para `salaUsuario(vitima)` | App antigo ignora evento desconhecido. |
| `loja:estado` | emitido a cada crédito e compra | também quando muda o conjunto de bônus ou poções da pessoa (transmissão, jogo, entrada/saída do comprador de grupo) | Mesmo evento e formato. |
| `OlaPayload.recursos` (`tempo-real.ts:414`) | — | + `pocoes: true` | App novo esconde Poções diante de servidor antigo. |
| `CodigoErro` (`protocolo.ts:168`) | — | + `limite_diario`, `escudo_guardado`, `sem_vitima` | App antigo não chama a rota. |
| `TIPOS_AUDITORIA` / `ROTULOS_AUDITORIA` | `loja_compra` | `loja_compra` também para poções, com `detalhes: { item: 'pocao:<tipo>', valor, resultado? }`; + `pontos_roubo` ("roubou pontos", com vítima e valor) | App antigo mostra o tipo novo sem rótulo. |
| `creditar` (`dominio/loja.ts:59`, interno) | `(banco, usuarioId, pontos, movimentoId, agora)` | `(banco, usuarioId, { minutos, bonusPct, multiplicadorGrupo }, movimentoId, agora, config)`, devolve `{ movimentoId, mudouPocao }` | Interno; testes de `loja-dominio` e `pontos` ajustados. |
| `criarTela` (`tela.ts`) | — | + opção `aoMudar()` chamada em `ativas.set/delete`; + `transmitindo(usuarioId, canalVozId): boolean` | Interno. |
| Config (`config.ts:133-152`, `deploy/exemplo.env`) | `PONTOS_POR_MINUTO`, `PRECO_*` | + `PRECO_POCAO_IMPULSO` (600), `PRECO_POCAO_GRUPO` (600), `PRECO_POCAO_CAOS` (800), `PRECO_POCAO_ESCUDO` (500), `PRECO_POCAO_ROUBADA` (400); `POCAO_IMPULSO_MILESIMOS` (3000), `POCAO_GRUPO_MILESIMOS` (1500), `POCAO_MINUTOS` (120); `POCAO_CAOS_FAIXA` (2000), `POCAO_ROUBADA_MAX` (500); `LIMITE_DIA_CAOS` (1), `LIMITE_DIA_ROUBADA` (1); `BONUS_TRANSMISSAO_PCT` (50), `BONUS_JUNTOS_PCT` (50), `BONUS_SEQUENCIA_PCT_DIA` (10), `BONUS_SEQUENCIA_MAX_PCT` (50), `SEQUENCIA_MINUTOS_DIA` (10) | Todas com padrão; nenhuma obrigatória. |

## 4. Dados

Migração **027** no fim de `MIGRACOES` (`server/src/db/migracoes.ts`; a última é a 026). Roda em transação, com o backup `VACUUM INTO` automático antes (`db/banco.ts:26-40`).

```sql
-- 027 — pocoes-e-bonus: estado de pontos por conta, poções ativas e tipos novos no extrato.
ALTER TABLE pontos_saldos ADD COLUMN fracao_milesimos INTEGER NOT NULL DEFAULT 0 CHECK (fracao_milesimos BETWEEN 0 AND 999);
ALTER TABLE pontos_saldos ADD COLUMN escudo INTEGER NOT NULL DEFAULT 0 CHECK (escudo IN (0, 1));
ALTER TABLE pontos_saldos ADD COLUMN seq_dias INTEGER NOT NULL DEFAULT 0;     -- dias seguidos até seq_ultimo_dia
ALTER TABLE pontos_saldos ADD COLUMN seq_ultimo_dia TEXT;                      -- 'AAAA-MM-DD' do último dia que contou
ALTER TABLE pontos_saldos ADD COLUMN dia_atual TEXT;                           -- dia de minutos_dia
ALTER TABLE pontos_saldos ADD COLUMN minutos_dia INTEGER NOT NULL DEFAULT 0;   -- minutos válidos em dia_atual

CREATE TABLE pocoes_ativas (
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL CHECK (tipo IN ('impulso', 'grupo')),
  minutos_restantes INTEGER NOT NULL CHECK (minutos_restantes > 0),
  atualizado_em INTEGER NOT NULL,
  PRIMARY KEY (usuario_id, tipo)
);

-- O CHECK de tipo não se altera no SQLite: recria pontos_movimentos.
CREATE TABLE pontos_movimentos_nova (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL CHECK (tipo IN ('ganho', 'compra', 'caos', 'roubo')),
  item TEXT,
  valor INTEGER NOT NULL,
  contraparte_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  criado_em INTEGER NOT NULL,
  atualizado_em INTEGER NOT NULL
);
INSERT INTO pontos_movimentos_nova (id, usuario_id, tipo, item, valor, criado_em, atualizado_em)
  SELECT id, usuario_id, tipo, item, valor, criado_em, atualizado_em FROM pontos_movimentos;
DROP TABLE pontos_movimentos;
ALTER TABLE pontos_movimentos_nova RENAME TO pontos_movimentos;
CREATE INDEX pontos_movimentos_usuario ON pontos_movimentos (usuario_id, id DESC);
```

As colunas de `pontos_movimentos` acima seguem a 017. A tarefa confere a definição exata (`migracoes.ts:228-237`) e copia tudo o que existir lá, inclusive valores padrão e chaves estrangeiras.

**Movimentos.**

| Movimento | `tipo` | `item` | `valor` | `contraparte_id` |
| --- | --- | --- | --- | --- |
| Compra de poção | `compra` | `pocao:impulso` / `grupo` / `caos` / `escudo` / `roubada` | −preço | — |
| Resultado do caos | `caos` | `escudo` se protegeu, senão NULL | o que de fato mudou no saldo (CA-19: −200; protegido: 0) | — |
| Roubo, lado de quem rouba | `roubo` | — | +v | vítima |
| Roubo, lado da vítima | `roubo` | — | −v | quem roubou |

**Regras de estado:**
- **Limite diário** não tem coluna. Dentro da transação da compra, conta as linhas `compra` com `item = 'pocao:caos'` (ou `'pocao:roubada'`) do usuário com `criado_em > agora − 27 h` e `diaDe(criado_em) = diaDe(agora)`. O índice `(usuario_id, id DESC)` basta: são poucas linhas por conta.
- **Poções:** existir a linha significa poção ativa. A recompra faz `ON CONFLICT (usuario_id, tipo) DO UPDATE SET minutos_restantes = minutos_restantes + excluded.minutos_restantes` (CA-15). Ao chegar a 0, a linha é apagada.
- **Sequência:** é calculada no crédito pela função pura `sequencia(linha, hoje)` em `dominio/loja.ts`:
  1. Se `dia_atual ≠ hoje`, zera `minutos_dia`.
  2. `ateOntem` vale `seq_dias` se `seq_ultimo_dia = ontem`, `seq_dias − 1` se `= hoje`, e 0 nos outros casos.
  3. `bonusPct = min(ateOntem × 10, 50)`.
  4. `minutos_dia += k`. Com `≥ 10` e `seq_ultimo_dia ≠ hoje`, grava `seq_dias = ateOntem + 1` e `seq_ultimo_dia = hoje`.
- **Volume:** são até ~4 contas. Cada minuto creditado continua sendo uma transação curta por conta. O extrato ganha de 1 a 3 linhas por poção comprada.
- **Dados existentes:** as colunas novas nascem com padrão: fração 0, sem escudo, sequência 0. Todo mundo começa a sequência do zero, porque não existe histórico de minutos por dia. Os movimentos são copiados sem mudar.
- **Rollback:** a migração não tem volta automática. O caminho é restaurar o backup `VACUUM INTO` gerado antes dela; o servidor antigo não abre um `user_version` maior. Ver seção 10.

**Dia em Brasília:** novo `server/src/dominio/dia.ts` com `diaDe(ms)` (o `Intl` en-CA com `America/Sao_Paulo` de `soData`, que passa a reexportá-lo) e `diaAnterior(dia)`.

## 5. Integrações externas
Não se aplica. Não há serviço externo novo. O jogo vem da atividade que o app já manda (Steam local), e o sorteio usa `node:crypto`.

## 6. Segurança
- **Autorização:** `POST /api/loja/pocao` usa `daConta` e o limitador da loja (`routes/loja.ts:29`), como a compra atual. O roubo só alcança quem o servidor vê na mesma sala de voz do comprador, nunca um id vindo do app.
- **Integridade:** bônus, multiplicador, sorteio, escudo, limite e vítima são decididos no servidor. Transmissão e jogo vêm do estado que o servidor já tem (`tela.ts ativas`, `tempo-real.ts atividades`). Um app alterado pode mentir o jogo, como já pode hoje na atividade. Aceito para um grupo de 4 amigos (R-8).
- **Sorteio:** `randomInt` de `node:crypto`. `Math.random` não é usado.
- **Atomicidade:** cada compra é uma `banco.transaction(...).immediate()`. A conexão SQLite é única e síncrona, então duas compras não se intercalam (CA-22). Os débitos são condicionais (`WHERE saldo >= ?`) e o `CHECK (saldo >= 0)` continua.
- **Dados pessoais:** o roubo mostra o nome de quem roubou (RN-18, decisão do usuário). O nome é o mesmo que já aparece no canal, sem dado novo exposto. A faixa do sorteio não vai para o app, nem no DTO, nem no catálogo.
- **Auditoria:** `loja_compra` para poções e `pontos_roubo` para o roubo, como a compra atual.

## 7. Observabilidade
- `registrarErro` no crédito (já existe) e na compra de poção.
- Log `info` por poção comprada: tipo, preço, sorteio bruto, efeito no saldo, escudo e vítima. O sorteio bruto fica só no log do servidor, para calibrar a faixa.
- Auditoria (seção 6) visível no painel de auditoria do app.
- Diagnóstico: o extrato da conta mostra cada compra, resultado e roubo. Se um ganho parecer errado, `pocoes_ativas` e as colunas de sequência em `pontos_saldos` explicam o multiplicador.

## 8. Estratégia de testes

Arquivos novos: `server/test/pocoes.test.ts` (domínio e rota), `server/test/dia.test.ts`, `shared/src/loja.test.ts` (estendido) e `client/src/renderer/telas/TelaLoja.pocoes.test.tsx`. Os testes unitários de `pontos` usam relógio fixo, como `server/test/pontos.test.ts`, e os de integração usam `PONTOS_MINUTO_MS=200`.

| Critério de aceite | Teste unitário | Teste de contrato/integração | Validação no ambiente |
| --- | --- | --- | --- |
| CA-1 | `pontos.test`: Ana transmitindo com jogo e Beto, 10 min → 45/30 | tempo real com `tela:pedir` + `presenca:atividade` → saldo | Humana: transmitir um jogo real por 10 min |
| CA-2 | `pontos.test`: transmitindo sem `jogo` → 30 | | |
| CA-3 | `pontos.test`: escolha invisível e jogo presente → 45 (lê `atividades` bruto) | | |
| CA-4 | `pontos.test`: câmera ligada não muda o ganho | | |
| CA-5 | `TelaPrincipal`/aviso: `prefAtividade.jogos=false` + transmitindo → aviso com botão; clique → `setConfigAberta('atividade')` (fechando antes, R-9) | | Humana: clicar e cair em Atividade |
| CA-6 | aviso sem botão com `jogos=true` e `jogoDetectado=false`; some quando `jogoDetectado` vira true | `loja:estado` emitido quando a atividade muda | |
| CA-7, CA-8 | `bonusDoMomento`: mesmo jogo → juntos; jogos diferentes → não | | |
| CA-9 | `pontos.test`: transmissão + juntos → 60/45 | | |
| CA-10, CA-11, CA-12 | `sequencia()` pura: 4º dia +30%, 8º dia +50%, dia com 9 min zera | `loja-dominio`: crédito com dias simulados | |
| CA-13 | `creditar`: 4,5/min → 1 min sobe 4 e fração 500; 2º min sobe 5 | | |
| CA-14, CA-15 | `creditar`: impulso consome só em minuto válido; recompra soma 120 | | |
| CA-16, CA-17 | `pontos.test`: grupo no canal ×1,5; quem sai perde; impulso + grupo → ×3; as duas consomem | | |
| CA-18, CA-19 | `comprarPocao('caos')` com `sortear` injetado: saldo final, linha `caos` com efeito real | rota: resposta sem faixa | |
| CA-20 | 10.000 sorteios reais: todos em [−2000, 2000], saldo ≥ 0 | | |
| CA-21 | `dia.test`: `diaDe` em 02:50Z e 03:05Z; limite recusa no mesmo dia e libera no seguinte | | |
| CA-22 | duas chamadas síncronas seguidas: a segunda dá `limite_diario` | duas requisições em paralelo à rota | |
| CA-23, CA-24, CA-25 | escudo: negativo vira 0 e é gasto; positivo também gasta; segundo escudo → `escudo_guardado` | | |
| CA-26 | roubada: vítima no canal, valor ≤ saldo da vítima, 3 linhas | rota + `pontos:roubado` na sala da vítima | Humana: dois apps, ver o aviso |
| CA-27, CA-28 | sozinho → `sem_vitima` sem cobrar; segunda no dia → `limite_diario` | | |
| CA-29 | `TelaPrincipal`: painel com "Impulso ×3 · 42 min", sequência e escudo a partir do `LojaEstadoDto` | | |
| CA-30 | admin compra impulso e paga 600 | rota com admin → 200 | |
| CA-31 | config com preço e faixa novos → aplicados | `GET /api/loja` com `precos.pocoes` | |
| CA-32 | poção, fração e sequência lidas do banco depois de recriar `criarPontos` | servidor de teste reiniciado com o mesmo arquivo | |
| CA-33 | | cliente de socket sem `recursos.pocoes` ganha os bônus | |
| CA-34 | `JanelaNovidades`: texto da versão sem números de faixa | | |
| Regressão | todos os testes de `pontos`, `loja`, `loja-dominio`, `TelaLoja` atuais passam com o `creditar` novo | `client/e2e/loja.spec.ts` | |

O E2E novo em `client/e2e/pocoes.spec.ts` compra o impulso e o caos (com `POCAO_CAOS_FAIXA` pequena) e confere o painel e o extrato.

## 9. Riscos e decisões

| # | Risco / decisão | Opções | Escolha e motivo |
| --- | --- | --- | --- |
| R-1 | Como cumprir "minuto inteiro" (RN-2, RN-5) | interseção no trecho; dividir o trecho a cada mudança; amostra no tique; linha do tempo de intervalos | **Interseção no trecho** (ADR-1): o trecho ganha `estado` e `doMinuto`, e `atualizar()` roda também na mudança de atividade e de tela. É a menor mudança. Dividir o trecho perde a base do minuto parcial, e a amostra dá para burlar ligando no segundo 59. |
| R-2 | Fração de ponto (RN-8) | coluna em milésimos; memória; saldo em milésimos | **Coluna `fracao_milesimos`** (ADR-2): sobrevive a reinício e o saldo continua inteiro. Hoje `creditar` descarta fração em silêncio (`loja.ts:61`), e há teste de regressão para isso. |
| R-3 | Onde guardar escudo, sequência e poções | colunas em `pontos_saldos` + tabela de poções; uma tabela por conceito | **Colunas + `pocoes_ativas`** (ADR-2, ADR-3): é a linha que o crédito já grava. O limite diário sai do extrato, sem estado duplicado. |
| R-4 | Consumo das poções | no crédito; em memória com gravação periódica; vencimento por hora | **No crédito, na mesma transação** (ADR-3): perde no máximo 1 minuto (CA-32). Vencimento por hora contraria RN-9. |
| R-5 | Compra de poção | rota nova; estender `ItemLoja`/`comprar()` | **Rota nova `POST /api/loja/pocao`** (ADR-4): `comprar()` recusa o admin (RN-20 pede o contrário) e só devolve o estado, sem lugar para o resultado. |
| R-6 | Tipos novos no extrato de apps antigos | campos e tipos novos; esconder do app antigo | **Tipos novos** (ADR-5): o app antigo mostra "Compra ±v" no caos e no roubo até atualizar. Escondê-los deixaria o saldo mudar sem explicação. |
| R-7 | `pontos_movimentos` recriada na 027 | recriar com o CHECK novo; reusar `ganho`/`compra` com `item` | **Recriar**: deixa o extrato honesto (`caos`, `roubo` com contraparte). O backup automático cobre a migração. |
| R-8 | App alterado pode mentir o jogo | aceitar; validar o jogo fora do app | **Aceitar**: é o mesmo nível de confiança da atividade de hoje, num grupo de 4 amigos. A funcional já define "jogo detectado" como a atividade recebida (RN-3). |
| R-9 | `TelaConfiguracoes` lê `secaoInicial` só no primeiro render (`TelaConfiguracoes.tsx:140`) | fechar e reabrir; tornar a seção controlada | **Fechar e reabrir** como `aoAbrirLoja` (`TelaPrincipal.tsx:2797-2800`): `setConfigAberta(null)` e depois `'atividade'`. |
| R-10 | Invisível não recebe o próprio jogo (`atividadeVisivel`, `tempo-real.ts:180`) | o app ler `atividades[eu]`; o servidor mandar `jogoDetectado` | **`jogoDetectado` no `LojaEstadoDto`**: senão o aviso diria "sem jogo" a quem está invisível jogando. |
| R-11 | Poção de grupo com o comprador surdo, em carência ou sozinho | vale enquanto ele estiver no canal; vale só nos minutos válidos dele | **Só nos minutos válidos do comprador**, como diz a RN-10 ("durante 120 minutos válidos do comprador"). Assim ninguém fica surdo para dar ×1,5 infinito ao canal. |
| R-12 | Quem pode ser vítima | qualquer presença no canal; só quem está ganhando | **Qualquer pessoa na presença de voz do canal, inclusive surda, exceto em carência de queda.** A sala AFK é outro canal, então já fica fora. |
| R-13 | "Jogando juntos" com a outra pessoa surda | conta; não conta | **Conta**: RN-5 pede só estar no canal com o mesmo jogo. O bônus só é creditado a quem tem minuto válido. |
| R-14 | Roubo que dá 0 (sorteio 0 ou vítima zerada) | registrar e avisar; não registrar | **Registrar e avisar**, com valor 0: a poção foi usada e o limite do dia, gasto. |
| R-15 | Carga por minuto | — | O crédito continua sendo uma transação por conta por minuto, com até 4 contas. As poções de grupo são lidas uma vez por `atualizar()`, num instantâneo, e `estadoLoja` só sai quando algo muda. |
| R-16 | Dia em Brasília depende do ICU do Node | `Intl`; deslocamento fixo de −3 h | **`Intl`** (ADR-6), como o `soData` atual: já roda na imagem de produção. |

### ADRs
- **ADR-1, bônus de minuto inteiro por interseção no trecho.** O trecho guarda `estado` (bônus desde a última chamada) e `doMinuto` (interseção desde o início do minuto em andamento). Cada `atualizar()` faz `doMinuto ∩= estado` e credita os k minutos completos com `doMinuto`; depois `doMinuto = agora`. O multiplicador da poção é lido na hora do crédito. Consequência: um gatilho esquecido erra a favor do usuário em até 15 s, sem nunca perder o ganho base.
- **ADR-2, estado de pontos em `pontos_saldos` e fração em milésimos.** O ganho em milésimos é `porMinuto × (100 + bonusPct) × multMilesimos / 100`. O saldo sobe `floor((fração + ganho) / 1000)` e a fração guarda o resto. Consequência: `creditar` muda de assinatura e o UPDATE por minuto fica mais largo.
- **ADR-3, poções em `pocoes_ativas`, consumidas no crédito do dono.** O multiplicador é `max(impulso, grupo no canal, 1)`. Todas as poções do dono correm, mesmo a que não prevaleceu (RN-11). Quem só recebe o grupo não consome minutos.
- **ADR-4, compra de poção em rota própria e transação imediata.** Ordem: limite → débito → sorteio/escudo/roubo → extrato. O sorteio é injetável (`opcoes.sortear`) para os testes.
- **ADR-5, compatibilidade por campos opcionais.** Tipos novos no extrato, `recursos.pocoes` no `ola` e campos opcionais no estado.
- **ADR-6, dia em `America/Sao_Paulo` com `Intl`**, em `dominio/dia.ts`.

## 10. Implantação e rollback
1. **Servidor primeiro** (migração 027, contador e crédito novos, rota de poção). Os apps antigos passam a receber os bônus (CA-33) e não veem as poções.
2. **App novo** (`client`), que mostra Poções quando o `ola` traz `recursos.pocoes`.
3. **Novidades** da versão no mesmo app.

Sem feature flag: as poções só aparecem com app e servidor novos, e os bônus são inofensivos para o app antigo.

**Rollback:** parar o servidor, restaurar o backup `VACUUM INTO` criado antes da 027 (como nas migrações anteriores) e subir a imagem anterior. Perde-se o que foi ganho e comprado depois da implantação. Para ajustar a economia sem rollback, basta mudar as variáveis da seção 3 e reiniciar.

## 11. CI/CD
Não há CI no perfil (`ci: nenhum`). Validação local pelos comandos do perfil: `npm run build`, `npm run lint`, `npm test` e `npm run test:e2e`, sempre da raiz. A imagem do servidor e os pacotes do app seguem o fluxo de release atual. Só o `deploy/exemplo.env` ganha as variáveis novas.

> Aprovação: o plano só começa com esta especificação aprovada (registrada no topo).
