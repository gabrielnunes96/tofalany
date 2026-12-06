/**
 * Pontos e loja (RN-1 a RN-4, RN-14): conta os minutos em voz de cada conta e credita os pontos.
 * Trecho válido: em voz, sem surdo, fora da carência de queda e com mais alguém no canal (o ToOuvini nunca entra
 * na presença, então não conta). A presença é por conta (um segundo aparelho tira o primeiro), então não dobra.
 * O trecho em andamento vive em memória: um reinício perde no máximo o minuto corrente (R-12).
 *
 * pocoes-e-bonus (RN-2, RN-5, ADR-1): os bônus de transmissão com jogo e de jogando juntos valem só para o minuto em
 * que valeram do começo ao fim. O trecho guarda o estado desde a última conferência (`estado`) e a interseção desde o
 * início do minuto em andamento (`doMinuto`); por isso `atualizar()` também roda quando muda a tela ou a atividade.
 * A poção de grupo de outra pessoa (RN-10) é lida no instante do crédito e só vale com o minuto do comprador válido.
 */
export interface Participante {
  usuarioId: number;
  canalVozId: number;
  surdo: boolean;
  emCarencia: boolean;
  /** Jogo que o servidor recebe na atividade da conta (também de quem está invisível, RN-3). */
  jogo?: string;
  /** Transmitindo a tela no canal em que está. */
  transmitindo?: boolean;
}

/** Bônus que valem para a conta neste instante. */
export interface BonusMomento {
  transmissao: boolean;
  juntos: boolean;
}

/** O que o crédito precisa do contador, além dos minutos. */
export interface ContextoMinutos {
  /** Bônus do minuto inteiro, em % sobre o ganho base. */
  bonusPct: number;
  /** Maior poção de grupo de outra pessoa do canal, em milésimos (1000 = nenhuma). */
  grupoMilesimos: number;
}

/** O que vale agora para a conta: para o estado da loja e o painel. */
export interface ContextoConta {
  bonusAgora: BonusMomento;
  /** Poções de grupo de outras pessoas do canal que valem para a conta. */
  grupos: { deId: number; milesimos: number }[];
}

export interface OpcoesPontos {
  participantes: () => Participante[];
  minutoMs: number;
  /** Bônus em % (configuração): transmissão com jogo e jogando juntos. */
  bonus: { transmissaoPct: number; juntosPct: number };
  /** Contas com poção de grupo ativa e o multiplicador dela em milésimos (instantâneo do banco a cada conferência). */
  grupos: () => { compradores: ReadonlySet<number>; milesimos: number };
  /**
   * Credita os minutos completos e devolve a linha de ganho da sessão (dominio/loja.creditarVoz: o ganho por minuto,
   * os bônus e as poções são calculados lá).
   */
  creditar: (usuarioId: number, minutos: number, movimentoId: number | null, contexto: ContextoMinutos) => number | null;
  /** O saldo ou o que vale para a conta mudou: avisa as conexões dela. */
  avisar: (usuarioId: number) => void;
  registrarErro: (e: unknown) => void;
  agora?: () => number;
}

export interface Pontos {
  /** Reconfere quem está ganhando e credita os minutos completos (a cada mudança de voz, tela, atividade e a cada tique). */
  atualizar(): void;
  /** Bônus e poções de grupo de outros que valem agora para a conta (da última conferência). */
  contexto(usuarioId: number): ContextoConta;
}

const SEM_BONUS: BonusMomento = { transmissao: false, juntos: false };

/** Contas que estão ganhando agora. */
export function contasValidas(lista: readonly Participante[]): Set<number> {
  const ativos = lista.filter((p) => !p.emCarencia);
  const porCanal = new Map<number, number>();
  for (const p of ativos) porCanal.set(p.canalVozId, (porCanal.get(p.canalVozId) ?? 0) + 1);
  return new Set(ativos.filter((p) => !p.surdo && (porCanal.get(p.canalVozId) ?? 0) >= 2).map((p) => p.usuarioId));
}

/**
 * RN-2, RN-5: transmitindo com jogo detectado; mesmo jogo que outra pessoa do canal (fora da carência; surda conta).
 * Só para quem está fora da carência.
 */
export function bonusDoMomento(lista: readonly Participante[]): Map<number, BonusMomento> {
  const ativos = lista.filter((p) => !p.emCarencia);
  const r = new Map<number, BonusMomento>();
  for (const p of ativos) {
    const juntos = !!p.jogo && ativos.some((o) => o.usuarioId !== p.usuarioId && o.canalVozId === p.canalVozId && o.jogo === p.jogo);
    r.set(p.usuarioId, { transmissao: !!p.transmitindo && !!p.jogo, juntos });
  }
  return r;
}

const e = (a: BonusMomento, b: BonusMomento): BonusMomento => ({ transmissao: a.transmissao && b.transmissao, juntos: a.juntos && b.juntos });

interface Trecho {
  inicio: number;
  movimentoId: number | null;
  /** Bônus desde a última conferência. */
  estado: BonusMomento;
  /** Bônus que valeram desde o início do minuto em andamento. */
  doMinuto: BonusMomento;
}

export function criarPontos(opcoes: OpcoesPontos): Pontos {
  const agora = opcoes.agora ?? Date.now;
  /** Trecho válido em andamento, por conta. */
  const trechos = new Map<number, Trecho>();
  /** O que valia para cada conta na última conferência (para avisar quando muda). */
  let contextos = new Map<number, ContextoConta>();

  const pct = (b: BonusMomento) => (b.transmissao ? opcoes.bonus.transmissaoPct : 0) + (b.juntos ? opcoes.bonus.juntosPct : 0);

  function creditarCompletos(usuarioId: number, trecho: Trecho, instante: number, grupoMilesimos: number) {
    trecho.doMinuto = e(trecho.doMinuto, trecho.estado);
    const minutos = Math.floor((instante - trecho.inicio) / opcoes.minutoMs);
    if (minutos <= 0) return;
    // Só avança o início depois de gravar: se o banco falhar, os minutos ficam para a próxima vez.
    trecho.movimentoId = opcoes.creditar(usuarioId, minutos, trecho.movimentoId, { bonusPct: pct(trecho.doMinuto), grupoMilesimos });
    trecho.inicio += minutos * opcoes.minutoMs;
    // O minuto novo, ainda incompleto, só viu o estado desde a última conferência.
    trecho.doMinuto = trecho.estado;
    opcoes.avisar(usuarioId);
  }

  /** Poções de grupo de outras pessoas do mesmo canal com o minuto válido (RN-10, R-11). */
  function gruposPara(p: Participante, lista: readonly Participante[], validas: ReadonlySet<number>, grupos: ReturnType<OpcoesPontos['grupos']>) {
    return lista
      .filter((o) => o.usuarioId !== p.usuarioId && o.canalVozId === p.canalVozId && grupos.compradores.has(o.usuarioId) && validas.has(o.usuarioId))
      .map((o) => ({ deId: o.usuarioId, milesimos: grupos.milesimos }));
  }

  return {
    atualizar() {
      let lista: Participante[];
      let validas: Set<number>;
      let bonus: Map<number, BonusMomento>;
      let grupos: ReturnType<OpcoesPontos['grupos']>;
      const instante = agora();
      try {
        lista = opcoes.participantes();
        validas = contasValidas(lista);
        bonus = bonusDoMomento(lista);
        grupos = opcoes.grupos();
      } catch (erro) {
        opcoes.registrarErro(erro);
        return;
      }
      // O painel só mostra o que vale para quem está ganhando (surdo, sozinho ou em carência: nada).
      const novos = new Map<number, ContextoConta>();
      for (const p of lista) {
        if (validas.has(p.usuarioId)) novos.set(p.usuarioId, { bonusAgora: bonus.get(p.usuarioId) ?? SEM_BONUS, grupos: gruposPara(p, lista, validas, grupos) });
      }

      for (const [usuarioId, trecho] of trechos) {
        try {
          const g = novos.get(usuarioId)?.grupos ?? [];
          creditarCompletos(usuarioId, trecho, instante, Math.max(1000, ...g.map((x) => x.milesimos)));
        } catch (erro) {
          opcoes.registrarErro(erro);
        } finally {
          // Saiu do trecho válido: o minuto incompleto se perde (RN-1: só minuto completo).
          if (!validas.has(usuarioId)) trechos.delete(usuarioId);
          else trecho.estado = bonus.get(usuarioId) ?? SEM_BONUS;
        }
      }
      for (const usuarioId of validas) {
        if (trechos.has(usuarioId)) continue;
        const b = bonus.get(usuarioId) ?? SEM_BONUS;
        trechos.set(usuarioId, { inicio: instante, movimentoId: null, estado: b, doMinuto: b });
      }

      // O painel mostra bônus e poções de grupo: avisa quem teve isso mudado (inclusive quem saiu da voz). Fica para
      // depois do evento em andamento: `atualizar()` roda no meio da troca de voz, e o aviso não pode passar à frente dela.
      const antigos = contextos;
      contextos = novos;
      const mudaram = [...new Set([...antigos.keys(), ...novos.keys()])].filter((id) => JSON.stringify(antigos.get(id) ?? null) !== JSON.stringify(novos.get(id) ?? null));
      if (mudaram.length > 0)
        setImmediate(() => {
          for (const id of mudaram) {
            try {
              opcoes.avisar(id);
            } catch (erro) {
              opcoes.registrarErro(erro);
            }
          }
        });
    },
    contexto: (usuarioId) => contextos.get(usuarioId) ?? { bonusAgora: SEM_BONUS, grupos: [] },
  };
}
