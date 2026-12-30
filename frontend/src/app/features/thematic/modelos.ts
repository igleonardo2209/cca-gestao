export const MAX_TEMA = 80;
/** Cada um vale um quarto dos pontos que o livro dá à Thematic Class. */
export const CRITERIOS_THEMATIC = ['fala', 'desenvoltura', 'criatividade', 'capricho'] as const;

/** O critério do livro que recebe esta nota. O nome é o que a escola usa em todos os livros. */
export const ehThematic = (criterio: string): boolean => /thematic/i.test(criterio);

/** Como a nota aparece nas telas de notas: só o tema não diria de onde ela vem. */
export const nomeNaNota = (tema: string): string =>
  tema ? `Thematic Class: ${tema}` : 'Thematic Class';

const centavos = (v: number) => Math.round(v * 100) / 100;
export const maximoPorCriterio = (pontos: number): number =>
  centavos(pontos / CRITERIOS_THEMATIC.length);
/** A nota que vai para o boletim. */
export const somar = (valores: number[], pontos: number): number =>
  Math.min(pontos, centavos(valores.reduce((s, v) => s + v, 0)));

export interface DadosThematic {
  data: string;
  /** Pode ficar vazio até a turma escolher. */
  tema: string;
  /** Unidades do boletim que recebem a nota, como "1-2". A mesma nota vale em todas. */
  provas: string[];
}
export interface NovasThematics extends Omit<DadosThematic, 'data'> {
  /** Uma Thematic Class para cada um. */
  itens: { turmaId: number; data: string }[];
}
/** O que dá para marcar em um dia. */
export interface DiaThematic {
  data: string;
  /** Turmas com aula no dia. As que não têm horário cadastrado entram também. */
  turmaIds: number[];
  /** Têm aula, mas já têm Thematic Class neste dia. */
  jaMarcadas: number[];
}
export interface ThematicClass extends DadosThematic {
  id: number;
  turmaId: number;
  turma: string;
  emoji: string;
  /** Vazio enquanto a turma não tem livro definido. */
  livro: string;
  /** O livro desta turma dá pontos à Thematic Class. */
  temNota: boolean;
  alunos: number;
  comNota: number;
  podeMudar: boolean;
  /** Só no dia ou depois, com a unidade escolhida e as notas do livro abertas. */
  podeLancar: boolean;
}
/** Unidade do boletim em que a nota pode entrar. */
export interface UnidadeThematic {
  prova: string;
  pontos: number;
  /** Já recebe nota por outro caminho: no boletim vale a média. */
  jaTemNota: boolean;
}
export interface TurmaThematic {
  id: number;
  nome: string;
  emoji: string;
  idioma: string;
  /** Sem horário, o sistema não sabe em que dias ela tem aula. */
  semHorario: boolean;
}
export interface PainelThematic {
  podeMarcar: boolean;
  /** Onde a pessoa pode marcar. */
  turmas: TurmaThematic[];
  proximas: ThematicClass[];
  passadas: ThematicClass[];
}
export interface ThematicsDaTurma {
  podeMarcar: boolean;
  unidades: UnidadeThematic[];
  lista: ThematicClass[];
}
export interface AlunoThematic {
  id: number;
  codigo: string;
  nome: string;
  /** Na ordem de `CRITERIOS_THEMATIC`; `null` para quem ainda não tem nota. */
  valores: number[] | null;
}
export interface FolhaThematic {
  thematic: ThematicClass;
  unidades: UnidadeThematic[];
  /** O total que o livro dá; `null` sem unidade escolhida. */
  pontos: number | null;
  /** No CCA Champions: quanto cada aluno que apresentou dá à turma, e quanto ela já ganhou aqui. */
  champions: { cada: number; total: number };
  alunos: AlunoThematic[];
}
export interface NotaThematic {
  alunoId: number;
  /** O que a tela mostrava: se outra pessoa mudou antes, a gravação é recusada. */
  anterior: number[] | null;
  valores: number[] | null;
}
