/**
 * pocoes-e-bonus (RN-4, RF-2): enquanto transmito sem jogo detectado, explica por que não há bônus de transmissão.
 * Com "Mostrar o jogo que estou jogando" desligado, o botão leva direto a Configurações → Atividade.
 * `jogoDetectado` ausente = servidor sem poções: nada aparece.
 */
export function AvisoTransmissaoBonus({
  transmitindo,
  jogosLigado,
  jogoDetectado,
  aoAbrirAtividade,
}: {
  transmitindo: boolean;
  jogosLigado: boolean;
  jogoDetectado: boolean | undefined;
  aoAbrirAtividade: () => void;
}) {
  if (!transmitindo || jogoDetectado !== false) return null;
  if (jogosLigado)
    return (
      <p className="aviso-ok aviso-voz" role="status" data-testid="aviso-transmissao-bonus">
        <span>O bônus de transmissão vale só com um jogo aberto.</span>
      </p>
    );
  return (
    <p className="aviso-ok aviso-voz" role="status" data-testid="aviso-transmissao-bonus">
      <span>Sem bônus de transmissão: ligue “Mostrar o jogo que estou jogando” para ganhar pontos a mais transmitindo um jogo.</span>
      <button type="button" onClick={aoAbrirAtividade}>
        Abrir configurações
      </button>
    </p>
  );
}
