/** O professor finaliza, a coordenação revisa e a direção confirma. */
export type Etapa = 'ABERTA' | 'FINALIZADA' | 'REVISADA' | 'CONFIRMADA';
export type Resultado = 'APROVADO' | 'REPROVADO';
export type AcaoFechamento = 'FINALIZAR' | 'REVISAR' | 'CONFIRMAR';

export const TOM_ETAPA = {
  ABERTA: 'neutro',
  FINALIZADA: 'aviso',
  REVISADA: 'aviso',
  CONFIRMADA: 'sucesso',
} as const;
export const TOM_RESULTADO = { APROVADO: 'sucesso', REPROVADO: 'erro' } as const;

export interface AnoLetivo {
  ano: number;
  inicio: string;
  fim: string;
}
/** Um livro de uma turma: fechado naquele ano ou em andamento. */
export interface TurmaNoAno {
  chave: string;
  nome: string;
  livro: string;
  professor: string;
  etapa: Etapa;
  semAvaliacao: boolean;
  aprovados: number;
  reprovados: number;
  /** Alunos com nota obrigatória faltando. */
  pendentes: number;
}
export interface DetalheAno extends AnoLetivo {
  turmas: TurmaNoAno[];
}

/** O que acontece com a turma no último livro de uma coleção infantil. */
export type Destino = { encerrar: true } | { livroId: number };

export interface Passo {
  por: string;
  em: string;
}
export interface AlunoNoFechamento {
  id: number;
  nome: string;
  media: number | null;
  /** Previsto até a confirmação. Sem valor enquanto faltar nota. */
  resultado: Resultado | null;
  /** Provas obrigatórias com nota faltando. */
  faltam: string[];
}
export interface Fechamento {
  etapa: Etapa;
  finalizada: Passo | null;
  revisada: Passo | null;
  confirmada: Passo | null;
  /** Reaberta depois de confirmada: só coordenação e direção mexem nas notas. */
  reaberta: boolean;
  /** A turma já está em outro livro. */
  passado: boolean;
  semResultado: boolean;
  livro: string;
  proximo: string | null;
  /** Só na confirmação do último livro infantil: para onde a turma pode ir se não for encerrar. */
  destinos: { id: number; nome: string }[] | null;
  alunos: AlunoNoFechamento[];
  /** Já estavam em outra turma quando o resultado mudou, então o livro deles não foi alterado. */
  conferir: string[];
  /** A próxima etapa, quando o cargo permite. */
  acao: AcaoFechamento | null;
  podeReabrir: boolean;
}
