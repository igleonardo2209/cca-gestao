import { Cargo } from '../../core/modelos';

export type EventoAcesso =
  | 'ENTROU'
  | 'SAIU'
  | 'SENHA_ERRADA'
  | 'CODIGO_ERRADO'
  | 'CONTA_INEXISTENTE'
  | 'CONTA_BLOQUEADA'
  | 'EXPIROU'
  | 'SESSAO_ENCERRADA'
  | 'NEGADO'
  | 'DOIS_FATORES_LIGADO'
  | 'DOIS_FATORES_DESLIGADO';
export const EVENTOS_RUINS: EventoAcesso[] = [
  'SENHA_ERRADA',
  'CODIGO_ERRADO',
  'CONTA_INEXISTENTE',
  'CONTA_BLOQUEADA',
  'NEGADO',
];

export interface Acesso {
  id: number;
  em: string;
  /** Vazio quando o e-mail digitado não é de ninguém: o texto não é guardado. */
  quem: string;
  evento: EventoAcesso;
  aparelho: string;
  /** O que foi tentado, quando o acesso foi negado. */
  rota: string | null;
}
export interface SessaoAberta {
  id: number;
  colaboradorId: number;
  nome: string;
  cargo: Cargo;
  aparelho: string;
  inicio: string;
  ultimo: string;
  atual: boolean;
}
/** Verificação em duas etapas e aparelhos da própria pessoa. */
export interface SegurancaDaConta {
  doisFatores: boolean;
  /** Quantos códigos de reserva ainda não foram usados. */
  reservas: number;
  sessoes: SessaoAberta[];
}
export interface ChaveDoisFatores {
  segredo: string;
  /** Endereço que o aplicativo de códigos lê no QR code. */
  uri: string;
}

export type AcaoAuditada = 'CRIOU' | 'ALTEROU' | 'EXCLUIU' | 'CONSULTOU' | 'EXPORTOU';
export const ACOES_AUDITADAS: AcaoAuditada[] = [
  'ALTEROU',
  'CRIOU',
  'EXCLUIU',
  'CONSULTOU',
  'EXPORTOU',
];
export const TOM_ACAO = {
  CRIOU: 'sucesso',
  ALTEROU: 'aviso',
  EXCLUIU: 'erro',
  CONSULTOU: 'neutro',
  EXPORTOU: 'aviso',
} as const;
export type ValorAuditado = string | number | boolean | null;
export interface CampoAuditado {
  /** Texto em `auditoria.c_<campo>`. */
  campo: string;
  de: ValorAuditado;
  para: ValorAuditado;
  /** Mudou, mas o conteúdo é longo ou sensível demais para ficar aqui. */
  oculto?: true;
}
export interface RegistroAuditoria {
  id: number;
  em: string;
  por: string;
  cargo: Cargo;
  acao: AcaoAuditada;
  modulo: string;
  registro: string;
  rota: string | null;
  aparelho: string;
  campos: CampoAuditado[];
}

export type TipoAlerta =
  | 'CONTA_BLOQUEADA'
  | 'RAJADA_LOGIN'
  | 'ACESSOS_NEGADOS'
  | 'MUITAS_CONSULTAS'
  | 'ARQUIVO_PERIGOSO'
  | 'BACKUP_FALHOU';
export interface AlertaSeguranca {
  id: number;
  tipo: TipoAlerta;
  em: string;
  dados: Record<string, string | number>;
  rota: string | null;
  tratado: { por: string; em: string; conclusao: string } | null;
}
export interface PainelSeguranca {
  alertas: AlertaSeguranca[];
  usuarios: number;
  comDoisFatores: number;
  bloqueadas: number;
  sessoes: number;
}
