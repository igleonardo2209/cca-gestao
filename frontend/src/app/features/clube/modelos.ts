export const MAX_TEMA = 80;

/** Uma aula de conversação. Junta alunos de várias turmas do mesmo idioma. */
export interface DadosEncontro {
  data: string;
  inicio: string;
  fim: string;
  /** Pode ficar vazio. */
  tema: string;
  idioma: string;
  professorId: number;
}
export interface Encontro extends DadosEncontro {
  id: number;
  professor: string;
  /** A presença já foi salva, mesmo que ninguém tenha vindo. */
  registrado: boolean;
  presentes: number;
  podeMudar: boolean;
  /** Só no dia ou depois. */
  podeRegistrar: boolean;
}
/** No início de quem dá o encontro. */
export interface EncontroDoProfessor extends Encontro {
  agora: boolean;
  /** Já terminou e ninguém marcou a presença. */
  pendente: boolean;
}
export interface PainelClube {
  podeMarcar: boolean;
  /** Quem pode dar o encontro. O professor só marca os dele. */
  professores: { id: number; nome: string; idiomas: string[] }[];
  /** Do mais próximo ao mais distante. */
  proximos: Encontro[];
  /** De hoje para trás. */
  passados: Encontro[];
}
/** Só nome e turma: o professor do dia vê aqui alunos que não são dele. */
export interface AlunoDoClube {
  id: number;
  nome: string;
  turmaId: number;
  turma: string;
  emoji: string;
}
export interface FolhaEncontro {
  encontro: Encontro;
  /** Todos os que podem ser marcados, de todas as turmas. */
  alunos: AlunoDoClube[];
  /** Quem veio, na ordem em que foi marcado. */
  presentes: (AlunoDoClube & { venceu: boolean })[];
  /** Turmas que ainda não têm aluno cadastrado. */
  semAlunos: number;
  /** Quanto vale cada presença e cada vitória neste encontro. */
  pontos: PontosDoClube;
}
export interface PontosDoClube {
  presenca: number;
  vencedor: number;
}
/** Um encontro a que o aluno foi. */
export interface IdaAoClube {
  id: number;
  data: string;
  tema: string;
  turma: string;
  venceu: boolean;
}
