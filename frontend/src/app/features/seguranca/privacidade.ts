/** Backups, LGPD e autorização de uso de imagem. */
export interface Backup {
  id: number;
  tipo: 'DIARIO' | 'SEMANAL' | 'MANUAL';
  inicio: string;
  fim: string;
  situacao: 'CONCLUIDO' | 'FALHOU';
  /** Em bytes. */
  tamanhoBanco: number;
  tamanhoArquivos: number;
  /** Conferido depois de gravar: sem isso, o backup não conta como concluído. */
  hash: string | null;
  /** Última restauração de ensaio feita com ele. */
  testadoEm: string | null;
}
export interface Restauracao {
  id: number;
  backupId: number;
  backupEm: string;
  motivo: string;
  situacao: 'SOLICITADA' | 'CANCELADA';
  em: string;
  por: string;
}
export interface PainelBackups {
  backups: Backup[];
  restauracoes: Restauracao[];
  ultimo: string | null;
  ultimoTeste: string | null;
}
/** O que a direção digita para confirmar uma ação sem volta. */
export const PALAVRA = { restaurar: 'RESTAURAR', anonimizar: 'ANONIMIZAR' } as const;

export const TIPOS_PEDIDO = ['ACESSO', 'EXPORTACAO', 'CORRECAO', 'EXCLUSAO'] as const;
export type TipoPedido = (typeof TIPOS_PEDIDO)[number];
export type TipoTitular = 'alunos' | 'responsaveis' | 'equipe';
export interface Titular {
  tipo: TipoTitular;
  id: number;
  nome: string;
  /** Aluno: o código. Equipe: vazio. */
  codigo: string;
  /** Pode ser anonimizado agora. */
  anonimizavel: boolean;
  anonimizado: boolean;
}
export interface NovoPedido {
  tipo: TipoPedido;
  titular: { tipo: TipoTitular; id: number };
  /** Quem pediu, se não foi a própria pessoa. */
  solicitante: string;
  detalhe: string;
}
export interface PedidoLgpd extends Omit<NovoPedido, 'titular'> {
  id: number;
  titular: Titular;
  em: string;
  prazo: string;
  situacao: 'ABERTO' | 'ATENDIDO' | 'NEGADO';
  resposta: string;
  por: string;
  concluidoEm: string | null;
}
/** Prazo da LGPD (art. 19) para entregar a declaração completa. */
export const PRAZO_DIAS = 15;

export interface PainelLgpd {
  pedidos: PedidoLgpd[];
  /** Inativos há mais tempo que o prazo de guarda. */
  vencidos: { id: number; codigo: string; nome: string; desde: string }[];
  retencaoAnos: number;
  semAutorizacao: { id: number; codigo: string; nome: string }[];
}
/** Colunas em `auditoria.c_<campo>`; valores como na auditoria. */
export interface SecaoExportada {
  id: string;
  colunas: string[];
  linhas: (string | number | boolean | null)[][];
}

export interface AutorizacaoImagem {
  /** Nome do responsável, ou do próprio aluno se for maior. */
  por: string;
  data: string;
  registradoPor: string;
  revogadaEm: string | null;
}
export interface NovaAutorizacao {
  /** Nulo quando o próprio aluno, maior de idade, assina. */
  responsavelId: number | null;
  data: string;
}
