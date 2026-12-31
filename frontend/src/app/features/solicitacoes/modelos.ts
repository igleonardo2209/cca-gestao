import type { Cargo } from '../../core/modelos';

export const TIPOS = ['PROVA', 'PAGINAS', 'MATERIAL', 'OUTRO'] as const;
export type TipoSolicitacao = (typeof TIPOS)[number];
/** Quem pode receber. A ordem é a do formulário: a secretaria vem escolhida. */
export const SETORES = ['SECRETARIA', 'COORDENACAO', 'DIRECAO'] as const;
export type Setor = (typeof SETORES)[number];
export type SituacaoSolicitacao =
  | 'ABERTA'
  | 'ANDAMENTO'
  | 'CONCLUIDA'
  | 'RECUSADA'
  /** Desistência de quem pediu. */
  | 'CANCELADA';

export const MAX_COPIAS = 500;
export const MAX_ASSUNTO = 120;
export const MAX_TEXTO = 1000;
/** Só para conferir o que foi digitado; o livro pode não ter o PDF no sistema. */
export const MAX_PAGINA = 2000;

export const deImpressao = (t: TipoSolicitacao): boolean => t === 'PROVA' || t === 'PAGINAS';
/** As que o cartão e a página contam. Recusada e cancelada ficam só na lista das encerradas. */
export const emAberto = (s: SituacaoSolicitacao): boolean => s === 'ABERTA' || s === 'ANDAMENTO';
/** O que quem pediu ainda acompanha: até ver o resultado e finalizar. */
export const acompanha = (s: Solicitacao): boolean => emAberto(s.situacao) || s.podeFinalizar;
/** Chave da situação na tela: a realizada que quem pediu já viu aparece como finalizada. */
export const rotuloDe = (s: Solicitacao): string =>
  s.finalizada && s.situacao === 'CONCLUIDA' ? 'FINALIZADA' : s.situacao;
/** Professor não recebe: não tem setor. */
export const setorDe = (cargo: Cargo): Setor | null =>
  cargo === 'COORDENACAO_PROFESSOR'
    ? 'COORDENACAO'
    : cargo === 'ADMINISTRADOR'
      ? 'DIRECAO'
      : (SETORES.find((s) => s === cargo) ?? null);

export interface DadosSolicitacao {
  tipo: TipoSolicitacao;
  setor: Setor;
  livroId: number | null;
  /** A lacuna do boletim, como "1-2". */
  prova: string | null;
  paginas: string;
  copias: number | null;
  turmaId: number | null;
  assunto: string;
  detalhe: string;
  prazo: string | null;
  urgente: boolean;
}
/** O que aconteceu, do pedido ao fim. As mensagens entram na mesma linha do tempo. */
export interface PassoSolicitacao {
  em: string;
  por: string;
  acao: SituacaoSolicitacao | 'FINALIZADA' | 'MENSAGEM';
  texto: string;
}
export interface Solicitacao extends DadosSolicitacao {
  id: number;
  situacao: SituacaoSolicitacao;
  /** Quem pediu indicou que viu o resultado. */
  finalizada: boolean;
  em: string;
  por: string;
  livro: string;
  turma: string;
  /** O PDF da prova ou do livro já está no sistema. */
  temPdf: boolean;
  /** Foi a própria pessoa que pediu. */
  minha: boolean;
  /** É do setor da pessoa: aparece na fila dela. */
  paraMim: boolean;
  podeAtender: boolean;
  /** Quem pediu e o administrador. */
  podeCancelar: boolean;
  /** Só quem pediu, depois de realizada ou recusada. */
  podeFinalizar: boolean;
  historico: PassoSolicitacao[];
}
export interface OpcoesSolicitacao {
  livros: { id: number; nome: string; provas: string[]; provasComPdf: string[]; pdf: boolean }[];
  turmas: { id: number; nome: string; livroId: number | null }[];
}

/** Para quem pediu: primeiro o que já tem resultado e espera ser visto. */
export const porAcompanhar = (x: Solicitacao, y: Solicitacao): number =>
  Number(y.podeFinalizar) - Number(x.podeFinalizar) || porPrioridade(x, y);

/** Na fila: o que está aberto primeiro, urgente antes, depois o prazo mais próximo. */
export function porPrioridade(x: Solicitacao, y: Solicitacao): number {
  return (
    Number(emAberto(y.situacao)) - Number(emAberto(x.situacao)) ||
    (emAberto(x.situacao)
      ? Number(y.urgente) - Number(x.urgente) ||
        (x.prazo ?? '9999').localeCompare(y.prazo ?? '9999') ||
        x.id - y.id
      : y.id - x.id)
  );
}
