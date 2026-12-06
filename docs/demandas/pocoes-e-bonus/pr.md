## Poções e bônus de pontos

Deixa o jogo dos pontos mais disputado. Além do tempo em voz, agora rendem pontos a mais:
- transmitir o jogo que você está jogando;
- jogar junto com os amigos;
- entrar todo dia.

Na loja entram cinco poções: impulso, grupo, caos, escudo e roubada.

### O que muda
| Tarefa | O que muda para quem usa | Commit |
| --- | --- | --- |
| T1 | Migração 027 (poções ativas, escudo, sequência, fração, extrato com a outra pessoa); dia em Brasília; preços e regras configuráveis por variável de ambiente; contratos novos no `shared` | `36d88b1` |
| T2 | O ganho em voz guarda a fração de ponto; sequência diária (+10% por dia seguido, até +50%); as poções ativas multiplicam o ganho | `68e8782` |
| T3 | Bônus por transmitir com jogo detectado e por jogar junto (2 ou mais no canal com o mesmo jogo); o bônus vale pelo minuto inteiro | `4cb54c7` |
| T4 | `POST /api/loja/pocao`: impulso (×3 por 120 min de voz, 600), grupo (600), caos (±2.000 escondido, 1 por dia, 800) e escudo (500) | `a900e29` |
| T5 | Poção roubada (400): tira até 500 pontos de alguém do mesmo canal de voz; a vítima recebe `pontos:roubado` com o nome de quem roubou | `6b710b6` |
| T6 | App: seção Poções na loja, resultado da compra e extrato com caos e roubo | `03815ca` |
| T7 | App: bônus e poções ativos abaixo do saldo; aviso de roubo que some sozinho | `f864704` |
| T8 | App: aviso de transmissão sem bônus, com o botão que abre Configurações → Atividade; o servidor manda sempre `jogoDetectado` | `8f16e93` |
| T9 | Notas da versão 0.21.0 (sem nenhum número) | `7bb9c4f` |
| T10 | E2E `client/e2e/pocoes.spec.ts` | `bf1b017` |

### Impacto em quem usa o app
- **App antigo com servidor novo:** recebe os bônus e não vê as poções. A seção só aparece quando o `ola` traz `recursos.pocoes`. Os campos novos do estado da loja são opcionais.
- **Extrato:** ganha os tipos `caos` e `roubo`, que mostram o nome da outra pessoa.
- **Administrador:** passa a gastar pontos, só em poções.
- **Atividade:** ligar "Mostrar o jogo que estou jogando" passa a valer pontos. A privacidade não muda.
- **Banco:** migração 027.

### Como foi validado
- `npm run build` e `npm run lint` limpos.
- `npm test`: 177 arquivos, 1194 testes passando.
- `npm run test:e2e`: 62 passaram e 4 foram pulados (captura de tela no Xvfb e o teste do pacote).
- Revisão por tarefa. Nas tarefas de saldo (T4 e T5) também houve revisão de segurança. Os achados estão nos cards (`docs/demandas/pocoes-e-bonus/cards/`).

### Pendências e decisões
- **T11, validação manual com o grupo, a fazer:**
  - transmitir um jogo da Steam por 10 minutos com alguém e conferir o ganho no extrato;
  - seguir o aviso de transmissão até Configurações → Atividade;
  - comprar o caos;
  - roubar alguém e ver o aviso no outro app.
- **Notas da 0.21.0:** o texto precisa de aprovação antes de gerar a versão. A troca do número da versão fica para esse momento.
- **Risco aceito (T5):** é o app que informa ao servidor que a pessoa está na voz. Dá para entrar num canal só para escolher quem roubar, mas a entrada aparece para todos e o aviso mostra quem roubou.

### Implantação
1. **Servidor primeiro:** migração 027, crédito novo e rota de poção. Faça antes o backup com `VACUUM INTO`, como nas migrações anteriores.
2. **App 0.21.0:** traz a seção Poções, o painel, os avisos e as novidades.
3. **Variáveis novas** em `deploy/exemplo.env`: `PRECO_POCAO_*`, `POCAO_*`, `LIMITE_DIA_*`, `BONUS_*` e `SEQUENCIA_MINUTOS_DIA`. Todas têm padrão, então nenhuma é obrigatória.
4. **Rollback:** parar o servidor, restaurar o backup e subir a imagem anterior. Para ajustar a economia sem rollback, basta mudar as variáveis e reiniciar.

Especificações: `docs/demandas/pocoes-e-bonus/`

🤖 Generated with [Claude Code](https://claude.com/claude-code)
