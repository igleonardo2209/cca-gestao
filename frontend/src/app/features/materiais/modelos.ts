export interface Criterio {
  nome: string;
  pontos: number;
  /** Abaixo deste valor o aluno fica em recuperação naquela lacuna, mesmo com o total acima da média. */
  minimo: number | null;
  /** O livro não fixa os pontos: em cada turma, o professor divide o que sobra da prova. */
  livre?: boolean;
  /** A nota sai das tarefas de casa conferidas nas unidades da prova. No máximo um por livro. */
  tarefas?: boolean;
}
/** Quanto um critério vale em uma prova. No rascunho pode faltar. */
export interface ValorNaProva {
  pontos: number | null;
  minimo: number | null;
}
/** Forma de avaliação de um livro: define as colunas (lacunas) e as linhas (critérios) do boletim. */
export interface Avaliacao {
  versao: number;
  unidades: number | null;
  unidadesPorProva: number | null;
  mediaMinima: number;
  criterios: Criterio[];
  /** Valores próprios de cada prova, por [prova][critério]. Sem isto, valem os do critério em todas. */
  porProva?: ValorNaProva[][] | null;
}
/** O professor ainda não dividiu os pontos desta prova. */
export const semDivisao = (a: Avaliacao, prova: number): boolean =>
  a.criterios.some((c, i) => c.livre && (a.porProva?.[prova]?.[i]?.pontos ?? null) === null);
/** Os critérios como valem em uma prova, contada a partir de 0. Única fonte de pontos e mínimos. */
export const criteriosNaProva = (a: Avaliacao, prova: number): Criterio[] =>
  a.criterios.map((c, i) => {
    const valor = a.porProva?.[prova]?.[i];
    if (!valor) return c;
    const { nome, tarefas } = c;
    return {
      nome,
      pontos: valor.pontos ?? 0,
      minimo: valor.minimo,
      ...(tarefas && { tarefas }),
    };
  });
export type Publico = 'GERAL' | 'INFANTIL';
/** Ocupa o lugar do livro na turma que ainda não escolheu o seu. */
export const LIVRO_A_DEFINIR = 'Livro a definir';
export interface DadosLivro {
  nome: string;
  colecao: string;
  idioma: string;
  nivel: string | null;
  publico: Publico;
  editora: string;
  descricao: string;
  /** Total de páginas, para o andamento das turmas. */
  paginas: number | null;
  proximoId: number | null;
  /** Pode ser escolhido em turmas novas. */
  disponivel: boolean;
}
/** O arquivo do livro. O conteúdo vem à parte, só quando alguém abre. */
export interface PdfDoLivro {
  nome: string;
  tamanho: number;
  /** Em que folha do PDF está a página 1 do livro. */
  primeira: number;
}
/** PDF de cada prova, pela lacuna do boletim: "1-2", "3-4"… */
export type Provas = Record<string, PdfDoLivro>;
/** O que cada lacuna guarda: a prova e as respostas dela. */
export const PARTES_PDF = ['provas', 'gabaritos'] as const;
export type PartePdf = (typeof PARTES_PDF)[number];
/** Onde o PDF fica no livro. Nulo é o do próprio livro. */
export type LugarDoPdf = `${PartePdf}/${string}` | null;
/** Em que campo do livro está cada parte. */
export const CAMPO_PDF = { provas: 'provasPdf', gabaritos: 'gabaritosPdf' } as const;
export const MAX_PDF = 100 * 1024 * 1024;
export const MAX_PRIMEIRA = 200;
export interface Livro extends DadosLivro {
  id: number;
  pdf?: PdfDoLivro | null;
  provasPdf?: Provas;
  gabaritosPdf?: Provas;
  ativo: Avaliacao | null;
  rascunho: Avaliacao | null;
}
export interface LivroEnviado extends DadosLivro {
  avaliacao: Omit<Avaliacao, 'versao'>;
  ativar: boolean;
}
export interface IdiomaEnsino {
  ativo: boolean;
  nome: string;
  niveis: string[];
}

export const MAX_UNIDADES = 60;

/** Divide as unidades em provas: 16 unidades de 2 em 2 viram 1-2, 3-4 … 15-16. A última pode ficar menor. */
export function lacunas(
  unidades: number | null | undefined,
  porProva: number | null | undefined,
): string[] {
  if (!Number.isInteger(unidades) || !Number.isInteger(porProva)) return [];
  const [total, passo] = [unidades!, porProva!];
  if (total < 1 || total > MAX_UNIDADES || passo < 1 || passo > total) return [];
  return Array.from({ length: Math.ceil(total / passo) }, (_, i) => {
    const [de, ate] = [i * passo + 1, Math.min(total, (i + 1) * passo)];
    return de === ate ? `${de}` : `${de}-${ate}`;
  });
}

/**
 * As provas de um livro, uma por lacuna do boletim. Livro sem critério de prova, como o
 * Pippa and Pop, não tem nenhuma.
 */
export const provasDoLivro = (a: Avaliacao | null): string[] =>
  a?.criterios.some((c) => /prova|escrita|oral/i.test(c.nome))
    ? lacunas(a.unidades, a.unidadesPorProva)
    : [];

/**
 * Quem está nele está se formando. Do infantil, a turma ainda pode seguir para outra coleção, então
 * ele não conta (D134).
 */
export const ultimoDoCurso = (l: Pick<DadosLivro, 'nome' | 'proximoId' | 'publico'>): boolean =>
  l.proximoId === null && l.publico !== 'INFANTIL' && l.nome !== LIVRO_A_DEFINIR;

/** Encadeia os livros pela indicação de "próximo", a partir dos que não vêm depois de nenhum outro. */
export function sequencias(livros: Livro[]): Livro[][] {
  const porId = new Map(livros.map((l) => [l.id, l]));
  const seguintes = new Set(livros.map((l) => l.proximoId));
  return livros
    .filter((l) => l.proximoId !== null && !seguintes.has(l.id))
    .map((inicio) => {
      const cadeia: Livro[] = [];
      for (
        let l: Livro | undefined = inicio;
        l && !cadeia.includes(l);
        l = porId.get(l.proximoId ?? -1)
      )
        cadeia.push(l);
      return cadeia;
    });
}
