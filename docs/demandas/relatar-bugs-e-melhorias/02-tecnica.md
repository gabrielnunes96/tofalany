# Relatar bugs, sugerir melhorias e áudios — Especificação técnica

> Demanda: `relatar-bugs-e-melhorias` · Base: funcional v2 · 29/12/2026 · Situação: **aprovada em 29/12/2026**

## 1. Visão da solução
Uma tabela `envios` guarda bugs, melhorias e áudios sugeridos, com a situação, a decisão e se o autor já viu o aviso. Decidir um bug ou um áudio passa pela mesma função e gera o mesmo aviso. O aviso é entregue na hora por Socket.IO e, para quem estava fora, no `ola` da próxima conexão. O áudio pendente fica em `envios` e só entra em `loja_audios` quando é aprovado.

```text
Membro -> POST /api/envios (bug, melhoria) ou /api/envios/audio -> envios
             melhoria: saldo + extrato na mesma transação
Admin  -> GET /api/admin/envios -> POST /api/admin/envios/:id/decidir
             bug confirmado: saldo + extrato   áudio aprovado: loja_audios
             -> 'envio:decidido' (app aberto) ou ola.avisosEnvios (depois) -> pop-up
Membro -> "Entendi" -> POST /api/envios/:id/visto
```

## 2. Componentes afetados
| Projeto | O que muda | Arquivos-chave |
| --- | --- | --- |
| `shared` | DTOs e validação dos envios; evento e campos do `ola`; tipos de auditoria; notas da versão | novo `src/envios.ts`; `src/protocolo.ts` (`OlaPayload`, `EventosServidor`); `src/auditoria.ts`; `src/loja.ts` (comentário de `MovimentoDto`); `src/novidades.ts` |
| `server` | Migração 028; domínio e rotas de envios; configuração; aviso em tempo real; limpeza ao remover conta | novos `src/dominio/envios.ts` e `src/routes/envios.ts`; `src/db/migracoes.ts`; `src/config.ts:153`; `src/realtime/tempo-real.ts:416` e `:551`; `src/routes/admin.ts:85`; `src/app.ts` |
| `client` | Tela do membro, tela do administrador, sugestão na loja, pop-up, texto do extrato | novos `telas/TelaRelatar.tsx`, `telas/TelaEnvios.tsx`, `componentes/AvisoEnvio.tsx`; `telas/TelaLoja.tsx:86` e `:473`; `telas/TelaPrincipal.tsx` (`Vista`, `podeVer`, menus); `servicos/api.ts`; `servicos/tempo-real.ts`; `estado/loja.ts` |
| `deploy` | Configurações novas comentadas | `exemplo.env` |

## 3. Contratos
| Contrato | Quem | Conteúdo |
| --- | --- | --- |
| `POST /api/envios` | sessão (`daConta`) | `{ tipo: 'bug' \| 'melhoria', texto, versaoApp?, sistema? }` → 201 `EnvioDto`. Erros: 400 `dados_invalidos`, 409 `limite_diario` (4ª melhoria), 409 `limite_pendentes` (6º bug), 429 `muitas_tentativas` |
| `POST /api/envios/audio` | sessão (`daConta`) | multipart `nome` + `arquivo` → 201 `EnvioDto`. Erros de áudio iguais aos do cadastro (413, 415, 422); 409 `limite_pendentes` (3º pendente) |
| `GET /api/envios` | sessão (`daConta`) | `{ envios: EnvioDto[], recompensas: { bug, melhoria }, limites, melhoriasHoje }`, só os da conta |
| `POST /api/envios/:id/visto` | autor | 204; repetir não dá erro; envio de outra conta → 404 |
| `GET /api/admin/envios` | administrador da instalação | `EnvioAdminDto[]` (com o autor), pendentes primeiro; `antes` e `limite` paginam os decididos |
| `POST /api/admin/envios/:id/decidir` | administrador da instalação | `{ decisao: 'aprovar' \| 'negar', mensagem?, raridade? }` → `EnvioAdminDto`. `raridade` obrigatória ao aprovar áudio. 409 `ja_decidido`; 409 `limite_sons` com a loja cheia (o áudio continua pendente) |
| evento `envio:decidido` | conexões do autor | `AvisoEnvioDto`: id, tipo, situação, pontos, mensagem, nome do áudio |
| evento `envios:pendentes` | conexões do administrador da instalação | quantos aguardam decisão |
| `ola` | — | `recursos.envios: true`; `avisosEnvios: AvisoEnvioDto[]`; `enviosPendentes: number` só para o administrador da instalação |

Tudo é novo, então nada existente quebra. App novo com servidor antigo: sem `recursos.envios`, esconde a opção. App antigo com servidor novo: ignora os campos e o evento; a recompensa aparece no extrato dele como "Tempo em voz", com o valor certo.

## 4. Dados
Migração 028, só com criação:

```sql
CREATE TABLE envios (
  id INTEGER PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL CHECK (tipo IN ('bug', 'melhoria', 'audio')),
  texto TEXT NOT NULL,              -- no áudio, o nome dele
  versao_app TEXT,
  sistema TEXT,
  arquivo TEXT,                     -- só áudio pendente
  duracao_ms INTEGER,
  situacao TEXT NOT NULL CHECK (situacao IN ('pendente', 'aprovado', 'negado', 'recebido')),
  mensagem TEXT,
  pontos INTEGER NOT NULL DEFAULT 0,
  criado_em INTEGER NOT NULL,
  decidido_em INTEGER,
  decidido_por INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  visto_em INTEGER
);
CREATE INDEX envios_usuario ON envios (usuario_id, id DESC);
CREATE INDEX envios_situacao ON envios (situacao, id DESC);
```

- Melhoria nasce como `recebido`; bug e áudio, como `pendente`.
- **Extrato:** a recompensa entra em `pontos_movimentos` como `tipo = 'ganho'` com `item = 'recompensa:bug'` ou `'recompensa:melhoria'`. O ganho de voz continua com `item` nulo (D-2).
- **Limites:** contados na tabela `envios`, dentro da transação do envio. O dia usa `diaDe` (`dominio/dia.ts`), como as poções.
- **Arquivo:** gravado pelo armazém depois de `conferirAudio`; se a transação falhar, é apagado, como no cadastro atual. Aprovado, passa para `loja_audios` e o campo `arquivo` do envio fica nulo. Negado, é apagado depois do commit.
- **Conta removida:** os envios dela saem na mesma transação da remoção, e os áudios pendentes são apagados depois do commit.
- **Volume:** poucas linhas por dia, num grupo de até 4 pessoas. Sem retenção automática.

**Configuração** (`config.envios`, lida com `inteiro(...)`):

| Variável | Padrão |
| --- | --- |
| `RECOMPENSA_BUG` | 800 |
| `RECOMPENSA_MELHORIA` | 50 |
| `LIMITE_DIA_MELHORIAS` | 3 |
| `LIMITE_BUGS_EM_ANALISE` | 5 |
| `LIMITE_AUDIOS_PENDENTES` | 2 |

## 5. Integrações externas
Não se aplica: tudo fica no servidor do grupo.

## 6. Segurança
- **Autorização:** as rotas de administrador usam `exigirSessao`, `exigirAdmin` e `exigirPrincipal`, como as dos áudios da loja. O autor vem sempre da sessão, nunca do corpo.
- **Pagamento único:** a decisão é um `UPDATE ... WHERE id = ? AND situacao = 'pendente'` na mesma transação do crédito. Sem linha alterada, responde 409 e nada é pago.
- **Upload:** conteúdo conferido por `conferirAudio`, 2 MB no máximo, nome aleatório. A quantidade de pendentes é conferida antes de ler o arquivo e de novo na transação.
- **Áudio pendente:** a URL só vai para o autor e o administrador. Quem tiver a URL aleatória consegue baixar, como em todo arquivo do app hoje.
- **Texto:** exibido pelo React como texto puro. Texto, mensagem, versão e sistema têm tamanho máximo no servidor.
- **Abuso:** `criarLimitador` com 10 envios por minuto por conta.
- **Dados pessoais:** versão do app e sistema operacional, com aviso no formulário.

## 7. Observabilidade
- Log de envio e decisão com id, tipo, conta e pontos, sem o texto.
- Auditoria: `envio_aprovado` ("aprovou o envio de") e `envio_negado` ("negou o envio de"), com o tipo e os pontos.

## 8. Estratégia de testes
| Critério | Servidor (Vitest) | App (Vitest, jsdom) | E2E |
| --- | --- | --- | --- |
| CA-1, CA-2 | envio de bug; textos de 9, 10, 2.000 e 2.001 caracteres | formulário | fluxo completo |
| CA-3, CA-4 | crédito, extrato e segunda decisão recusada | texto do extrato | fluxo completo |
| CA-5, CA-6 | evento, `ola` com aviso e sem ele depois de visto | pop-up e fila de avisos | negar com mensagem; reabrir o app |
| CA-7, CA-8 | crédito na hora; 4ª recusada; virada do dia em Brasília | restantes do dia | |
| CA-9 | 403 para membro e para administrador só de outro servidor | menu escondido | |
| CA-10 | configuração alterada; valor inválido impede o servidor de subir | | |
| CA-11 | a lista não traz envios de outra conta | situação de cada bug | |
| CA-12, CA-16 | 6º bug e 3º áudio recusados; decidir libera a vaga | | |
| CA-13 | pendente fora de `GET /api/loja` e do "Meus sons" | aparece só para o autor | |
| CA-14, CA-15 | aprovar como raro; negar apaga o arquivo; loja cheia mantém pendente | tela do administrador | sugerir, aprovar e ver à venda |
| CA-17 | arquivo inválido, longo e grande; nada fica na pasta | | |

Além dos critérios: migração em banco com dados e remoção de conta com áudio pendente.

## 9. Riscos e decisões
| # | Decisão ou risco | Opções | Escolha e motivo |
| --- | --- | --- | --- |
| D-1 | Onde guardar bugs, melhorias e áudios | uma tabela; uma por tipo | **Uma tabela**: decisão, aviso e limites são os mesmos. |
| D-2 | Recompensa no extrato | tipo novo; `ganho` com `item` | **`ganho` com `item`**: o SQLite não altera o `CHECK`, e um tipo novo exigiria recriar o extrato de produção. |
| D-3 | Áudio pendente | em `loja_audios` com marca; em `envios` | **Em `envios`**: loja, "Meus sons" e limite de 200 não precisam filtrar pendentes. |
| D-4 | Entrega do aviso | só evento; evento + `ola` | **Os dois**: o evento sozinho se perde com o app fechado. |
| D-5 | O administrador saber que chegou algo (fora da funcional) | abrir a tela para conferir; contador no menu | **Contador no menu**: sem ele, os envios podem ficar parados. Aprovado pelo usuário em 29/12/2026. |
| R-1 | Dois aparelhos abertos | — | O pop-up aparece nos dois e é fechado em cada um; na próxima entrada não volta. |
| R-2 | Vários avisos acumulados | — | Um pop-up por vez, do mais antigo para o mais novo. |

## 10. Implantação e rollback
1. Merge e tag da versão 0.25.0, que gera os instaladores e as imagens.
2. Atualizar o servidor; a migração roda ao subir. Os apps podem ser atualizados antes ou depois.
3. Configuração nova é opcional; sem ela valem os padrões.

**Desfazer:** voltar a imagem anterior. O servidor antigo abre o banco mais novo (`migrar` só avança, `db/banco.ts`) e ignora a tabela a mais. Antes de migrar, o servidor já copia o banco para `backup/`.

## 11. CI/CD
Sem mudança: o `release.yml` continua disparado pela tag. Testes, lint e build rodam localmente antes do PR.

> Aprovação: o plano só começa com esta especificação aprovada (registrada no topo).
