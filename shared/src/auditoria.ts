/** Tipos de evento da auditoria (RN-20). Nada das DMs entra aqui (RN-21). */
export const TIPOS_AUDITORIA = [
  'conta_criada',
  'login',
  'saiu',
  'aparelho_desconectado',
  'aparelho_registrado',
  'aparelho_removido',
  'voz_chamou',
  'online',
  'offline',
  'voz_entrou',
  'voz_saiu',
  'tela_iniciou',
  'tela_parou',
  'cargo_alterado',
  'conta_removida',
  'convite_trocado',
  'som_cadastrado',
  'som_trocado',
  'som_removido',
  'canal_criado',
  'canal_renomeado',
  'canal_removido',
  'canal_movido',
  'mensagem_apagada_admin',
  'mensagem_editada',
  'perfil_alterado',
  'mensagem_apagada',
  'mensagem_fixada',
  'voz_movido',
  'voz_desconectado',
  'voz_afk',
  'mensagem_desafixada',
  'senha_redefinida',
  'redefinicao_gerada',
  'servidor_criado',
  'servidor_editado',
  'entrou_no_servidor',
  'saiu_do_servidor',
  'convite_enviado',
  'atualizacao_pedida',
  'tirado_do_servidor',
  'castigo_aplicado',
  'castigo_removido',
  'expulso',
  'banido',
  'desbanido',
  'loja_compra',
  'pontos_roubo',
  'loja_audio_cadastrado',
  'loja_audio_alterado',
  'loja_audio_retirado',
  'envio_aprovado',
  'envio_negado',
  'dois_fatores_ligado',
  'dois_fatores_desligado',
] as const;

export type TipoAuditoria = (typeof TIPOS_AUDITORIA)[number];

/** Texto do evento na tela, completando "<pessoa> …". */
export const ROTULOS_AUDITORIA: Record<TipoAuditoria, string> = {
  conta_criada: 'criou a conta',
  login: 'entrou com usuário e senha',
  saiu: 'saiu da conta',
  aparelho_desconectado: 'desconectou um aparelho da conta',
  aparelho_registrado: 'registrou um aparelho para avisos',
  aparelho_removido: 'tirou um aparelho dos avisos',
  voz_chamou: 'chamou para a voz',
  online: 'ficou online',
  offline: 'ficou offline',
  voz_entrou: 'entrou no canal de voz',
  voz_saiu: 'saiu do canal de voz',
  tela_iniciou: 'começou a transmitir a tela',
  tela_parou: 'parou de transmitir a tela',
  cargo_alterado: 'alterou o cargo de',
  conta_removida: 'removeu a conta de',
  convite_trocado: 'trocou o código de convite',
  som_cadastrado: 'cadastrou um som',
  som_trocado: 'trocou um som',
  som_removido: 'removeu um som',
  canal_criado: 'criou o canal',
  canal_renomeado: 'renomeou o canal',
  canal_removido: 'removeu o canal',
  canal_movido: 'moveu o canal',
  mensagem_apagada_admin: 'apagou uma mensagem de',
  mensagem_editada: 'editou uma mensagem',
  perfil_alterado: 'mudou o perfil (fundo ou sobre mim)',
  mensagem_apagada: 'apagou uma mensagem',
  mensagem_fixada: 'fixou uma mensagem',
  voz_movido: 'moveu de sala',
  voz_desconectado: 'desconectou da chamada',
  voz_afk: 'foi para a sala de AFK por inatividade',
  mensagem_desafixada: 'desafixou uma mensagem',
  senha_redefinida: 'redefiniu a senha de',
  redefinicao_gerada: 'gerou um código de redefinição de senha para',
  servidor_criado: 'criou o servidor',
  servidor_editado: 'editou o servidor',
  entrou_no_servidor: 'entrou no servidor',
  saiu_do_servidor: 'saiu do servidor',
  convite_enviado: 'enviou um convite',
  atualizacao_pedida: 'pediu para atualizar o servidor',
  tirado_do_servidor: 'tirou do servidor',
  castigo_aplicado: 'pôs de castigo',
  castigo_removido: 'tirou o castigo de',
  expulso: 'expulsou',
  banido: 'baniu',
  desbanido: 'desbaniu',
  loja_compra: 'comprou na loja',
  pontos_roubo: 'roubou pontos de',
  loja_audio_cadastrado: 'cadastrou um áudio na loja',
  loja_audio_alterado: 'alterou um áudio da loja',
  loja_audio_retirado: 'tirou um áudio da loja',
  envio_aprovado: 'aprovou o envio de',
  envio_negado: 'negou o envio de',
  dois_fatores_ligado: 'ligou a autenticação em dois fatores',
  dois_fatores_desligado: 'desligou a autenticação em dois fatores de',
};

export const PRAZO_AUDITORIA_DIAS_PADRAO = 30;
/** RN-24: offline só é registrado se a pessoa não voltar nesse tempo. */
export const CARENCIA_OFFLINE_MS_PADRAO = 30_000;

export interface PessoaAuditoria {
  id: number;
  nome: string;
}

export interface RegistroAuditoriaDto {
  id: number;
  quando: number;
  tipo: TipoAuditoria;
  /** null = o host, por comando no servidor. */
  ator: PessoaAuditoria | null;
  alvo: PessoaAuditoria | null;
  canal: { id: number; nome: string } | null;
  /** Dados extras do momento (ex.: cargo novo, nome antigo do canal, motivo). */
  detalhes: Record<string, string | number>;
}

export interface FiltroAuditoria {
  pessoa?: number;
  tipo?: TipoAuditoria;
  canal?: number;
  de?: number;
  ate?: number;
  antes?: number;
  limite?: number;
}

export interface PaginaAuditoria {
  registros: RegistroAuditoriaDto[];
  fim: boolean;
}
