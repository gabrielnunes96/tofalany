# Poção do Larápio com prêmio raro — Especificação técnica

> Demanda: `larapio-premio-raro` · Versão 1 · 07/12/2026 · Situação: **aprovada em 07/12/2026** (o usuário autorizou seguir até o PR)

## 1. Visão da solução
`comprarRoubada` (`server/src/dominio/loja.ts:302`) passa a sortear em dois passos, com o mesmo `sortear` (gerador seguro, `randomInt`): primeiro `sortear(0, 1000) < roubadaPremioPorMil` decide o prêmio raro; se não saiu, `sortear(roubadaMin, roubadaMax + 1)`. O valor continua limitado ao saldo da vítima. Quando saiu o prêmio e algo foi levado, o resultado e o evento `pontos:roubado` levam `premio: true`, e o app troca os dois avisos pelo "Golpe de mestre!".

## 2. Componentes afetados
| Componente | Stack | Mudança | Arquivos |
| --- | --- | --- | --- |
| server | Node | configurações novas e validação; sorteio; `premio` no resultado e no aviso | `server/src/config.ts:72,178-181`; `server/src/dominio/loja.ts:296-336`; `server/src/routes/loja.ts:98-106` |
| shared | TS | `ResultadoPocaoDto.premio?`, payload de `pontos:roubado` com `premio?` | `shared/src/loja.ts:135`; `shared/src/protocolo.ts:819` |
| client | React | textos especiais | `telas/TelaLoja.tsx` (`textoResultadoPocao`); `componentes/IndicadoresPontos.tsx` (`textoRoubado`) |

## 3. Contratos
| Contrato | Antes | Depois | Compatibilidade |
| --- | --- | --- | --- |
| `POST /api/loja/pocao` (roubada) | `resultado: { valor, vitima }` | + `premio?: true` | Opcional, como `escudoProtegeu`; app antigo ignora. Aqui a ausência e o `false` significam o mesmo (roubo comum), então não precisa mandar `false`. |
| `pontos:roubado` | `{ deId, deNome, valor }` | + `premio?: true` | Idem. |
| Configuração | `POCAO_ROUBADA_MAX` (500) | `POCAO_ROUBADA_MIN` (200), `POCAO_ROUBADA_MAX` (1.000), `POCAO_ROUBADA_PREMIO` (6.000), `POCAO_ROUBADA_PREMIO_POR_MIL` (1, de 0 a 1.000) | A VM não define nenhuma (conferido em 07/12/2026). Mínimo maior que o máximo derruba o boot com mensagem. |

## 4. Dados
Não se aplica: o extrato continua com as mesmas linhas; o prêmio não é guardado (não há tela que o mostre depois).

## 5. Integrações externas
Não se aplica.

## 6. Segurança
O sorteio segue no servidor, com `randomInt` (criptográfico). A chance e os valores não vão ao app (RN-5).

## 7. Observabilidade
O log da compra (`routes/loja.ts:102`) ganha `premio` para dar para conferir na VM quantas vezes saiu.

## 8. Estratégia de testes
| CA | Teste |
| --- | --- |
| CA-1, CA-2, CA-4, CA-9, CA-10 | `pocoes-roubada.test.ts` com `sortear` fixo: comum nos extremos 200 e 1.000; prêmio com vítima de 10.000; vítima com 150; prêmio com vítima zerada sem `premio`; comum sem `premio` |
| CA-3 | `pocoes-roubada.test.ts`: 100.000 sorteios com o `sortearSeguro` real só na função de sorteio (sem banco), prêmio entre 0,05% e 0,15% |
| CA-5, CA-6 | `pocoes-base.test.ts`: configuração alterada e as recusas (mínimo > máximo; chance > 1.000) |
| CA-7 | `TelaLoja.pocoes.test.tsx` (já existe: nada de faixa) |
| CA-8 | `TelaLoja.pocoes.test.tsx` e `IndicadoresPontos.test.tsx` com `premio`; E2E com `POCAO_ROUBADA_PREMIO_POR_MIL=1000` (prêmio sempre) mostra o aviso especial na vítima |

## 9. Riscos e decisões
| ID | Decisão | Escolha |
| --- | --- | --- |
| D-1 | Onde fica o sorteio | Função pura `sortearRoubo(cfg, sortear)` exportada de `dominio/loja.ts`, usada por `comprarRoubada` e testada sozinha (CA-3 sem banco). |
| D-2 | Prêmio com vítima sem saldo | Sem `premio` (RN-6): o aviso especial só quando algo foi levado. |
| D-3 | Versão | Servidor e app: notas da próxima versão do app (0.24.0), sem números. |

## 10. Implantação e rollback
Servidor novo na VM vale sozinho (o valor muda; o app antigo mostra o aviso de sempre). O aviso especial chega com a versão nova do app. Rollback: voltar a imagem do servidor.

## 11. CI/CD
Sem mudança.
