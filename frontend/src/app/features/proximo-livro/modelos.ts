/** Com esta parte do livro feita, em %, a turma entra na lista. */
export const MINIMO_DO_LIVRO = 80;
export const FORMAS = ['PIX', 'DINHEIRO', 'CREDITO', 'DEBITO', 'BOLETO', 'TRANSFERENCIA'] as const;
export type Forma = (typeof FORMAS)[number];
export const MAX_PAGADOR = 120;
/** Em centavos. Dez mil reais: acima disso é erro de digitação. */
export const MAX_VALOR = 1_000_000;

export interface Pagamento {
  /** Em centavos. Zero é livro dado pela escola. */
  valor: number;
  pagador: string;
  forma: Forma;
  /** Em que dia o livro foi pedido. */
  data: string;
}
export interface Compra extends Pagamento {
  id: number;
  alunoId: number;
  livroId: number;
}
export interface Opcao {
  id: number;
  nome: string;
}
/** Um livro que se pode pedir. */
export interface Escolha extends Opcao {
  idioma: string;
}
export interface PedidoDeLivro {
  alunoId: number;
  aluno: string;
  codigo: string;
  /** `null`, como o nome vazio, quando quem comprou já saiu da turma. */
  turmaId: number | null;
  turma: string;
  emoji: string;
  percentual: number | null;
  /** Do livro: quem pede pode trocar por outro do mesmo idioma. */
  idioma: string;
  livroAtual: string;
  /** O da sequência ou, com a compra, o comprado. `null` quando a coleção acabou. */
  livroId: number | null;
  livro: string;
  /** `null` enquanto falta pedir. */
  compra: Compra | null;
}
export interface PainelProximoLivro {
  minimo: number;
  /** Os que faltam, por turma e nome; depois os feitos, do mais novo ao mais antigo. */
  pedidos: PedidoDeLivro[];
  /** Livros em uso sem o total de páginas: a turma deles nunca entra na lista. */
  semTotal: Opcao[];
}
