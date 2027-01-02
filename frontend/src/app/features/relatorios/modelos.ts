import { Papel } from '../configuracoes/modelos';

export type FiltroRelatorio =
  | 'ano'
  | 'periodo'
  | 'idioma'
  | 'nivel'
  | 'turma'
  | 'livro'
  | 'professor'
  | 'aluno'
  | 'faixa'
  | 'situacao';
export interface DefinicaoRelatorio {
  /** Textos em `relatorios.<id>` e `relatorios.<id>_ajuda`. */
  id: string;
  grupo: 'alunos' | 'frequencia' | 'avaliacoes' | 'turmas' | 'professores';
  /** Além de `relatorios:ver`: ninguém vê aqui o que não veria no módulo. */
  exige: string[];
  filtros: FiltroRelatorio[];
  /** Opções do filtro de situação, pela chave de tradução. */
  situacoes?: string[];
}

const DA_TURMA: FiltroRelatorio[] = ['idioma', 'turma', 'livro', 'professor'];
const ALUNOS = 'alunos:ver';
const FREQUENCIA = 'frequencia:ver';
const NOTAS = 'avaliacoes:ver';
const PROFESSORES = 'professores:ver';
const LIVRO = ['SEM_NOTAS', 'EM_ANDAMENTO', 'EM_RECUPERACAO', 'MEDIA_ATINGIDA'];
const FINAL = ['fechamento.APROVADO', 'fechamento.REPROVADO'];

export const RELATORIOS: DefinicaoRelatorio[] = [
  {
    id: 'alunos',
    grupo: 'alunos',
    exige: [ALUNOS],
    filtros: ['situacao', 'idioma', 'nivel', 'turma', 'livro', 'professor', 'aluno'],
    situacoes: ['alunos.ATIVO', 'alunos.INATIVO', 'alunos.DESISTENTE'],
  },
  {
    id: 'historico',
    grupo: 'alunos',
    exige: [ALUNOS, NOTAS, FREQUENCIA],
    filtros: ['aluno', ...DA_TURMA, 'nivel'],
  },
  {
    id: 'frequencia_alunos',
    grupo: 'frequencia',
    exige: [FREQUENCIA],
    filtros: ['ano', 'periodo', 'aluno', ...DA_TURMA, 'faixa', 'situacao'],
    situacoes: ['frequencia.baixa'],
  },
  {
    id: 'frequencia_turmas',
    grupo: 'frequencia',
    exige: [FREQUENCIA],
    filtros: ['ano', 'periodo', ...DA_TURMA, 'faixa'],
  },
  {
    id: 'faltas',
    grupo: 'frequencia',
    exige: [FREQUENCIA],
    filtros: ['ano', 'periodo', 'aluno', ...DA_TURMA, 'situacao'],
    situacoes: ['presenca.AUSENTE', 'presenca.JUSTIFICADO', 'presenca.REPOSTA'],
  },
  {
    id: 'notas',
    grupo: 'avaliacoes',
    exige: [NOTAS],
    filtros: ['ano', 'periodo', 'aluno', ...DA_TURMA, 'faixa'],
  },
  {
    id: 'medias_alunos',
    grupo: 'avaliacoes',
    exige: [NOTAS],
    filtros: ['aluno', ...DA_TURMA, 'faixa', 'situacao'],
    situacoes: LIVRO.map((s) => `notas.${s}`),
  },
  {
    id: 'medias_turmas',
    grupo: 'avaliacoes',
    exige: [NOTAS],
    filtros: [...DA_TURMA, 'faixa'],
  },
  {
    id: 'recuperacoes',
    grupo: 'avaliacoes',
    exige: [NOTAS],
    filtros: ['aluno', ...DA_TURMA, 'situacao'],
    situacoes: ['notas.RECUPERACAO', 'notas.ATINGIU', 'notas.PARCIAL'],
  },
  {
    id: 'aprovacao',
    grupo: 'avaliacoes',
    exige: [NOTAS],
    filtros: ['ano', 'aluno', ...DA_TURMA, 'faixa', 'situacao'],
    situacoes: FINAL,
  },
  {
    id: 'riscos',
    grupo: 'avaliacoes',
    exige: [NOTAS, FREQUENCIA],
    filtros: ['aluno', ...DA_TURMA, 'situacao'],
    situacoes: ['REPROVACAO', 'MEDIA', 'FREQUENCIA', 'BAIXO', 'PENDENTES'].map(
      (m) => `riscos.${m}`,
    ),
  },
  {
    id: 'turmas',
    grupo: 'turmas',
    exige: ['turmas:ver'],
    filtros: [...DA_TURMA, 'nivel', 'situacao'],
    situacoes: ['turmas.LIVRE', 'turmas.QUASE', 'turmas.LOTADA', 'turmas.encerrada'],
  },
  {
    id: 'professores',
    grupo: 'professores',
    exige: [PROFESSORES, FREQUENCIA],
    filtros: ['ano', 'periodo', 'professor'],
  },
  {
    id: 'desempenho',
    grupo: 'professores',
    exige: [PROFESSORES, NOTAS],
    filtros: DA_TURMA,
  },
  {
    id: 'ausencias',
    grupo: 'professores',
    exige: [PROFESSORES],
    filtros: ['ano', 'periodo', 'professor', 'situacao'],
    situacoes: ['FALTA', 'ATRASO', 'FERIAS', 'AFASTAMENTO'].map((x) => `ausencias.${x}`),
  },
  {
    id: 'substituicoes',
    grupo: 'professores',
    exige: [PROFESSORES, 'turmas:ver'],
    filtros: ['ano', 'periodo', 'idioma', 'turma', 'professor'],
  },
];

/** `chaves` traz uma ou mais chaves de tradução, separadas por `|`. */
export type TipoColuna = 'texto' | 'numero' | 'percentual' | 'data' | 'chaves';
export type Valor = string | number | null;
export interface ColunaRelatorio {
  /** Título em `relatorios.c_<id>`. */
  id: string;
  tipo: TipoColuna;
}
export type LinhaRelatorio = Record<string, Valor>;
export interface Relatorio {
  id: string;
  /** Só nos relatórios com período. */
  de: string | null;
  ate: string | null;
  colunas: ColunaRelatorio[];
  linhas: LinhaRelatorio[];
  resumo: (ColunaRelatorio & { valor: Valor })[];
  escola: Papel;
}
export interface OpcoesRelatorio {
  anos: number[];
  idiomas: string[];
  niveis: string[];
  turmas: { id: number; nome: string }[];
  livros: { id: number; nome: string }[];
  professores: { id: number; nome: string }[];
}
/** O que vai no endereço da consulta. Vazio é "todos". */
export type FiltrosRelatorio = Partial<
  Record<Exclude<FiltroRelatorio, 'periodo' | 'faixa'> | 'de' | 'ate' | 'min' | 'max', string>
>;
