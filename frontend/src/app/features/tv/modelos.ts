import type { DonoFoto } from '../../shared/fotos.service';
import type { TipoEvento } from '../calendario/modelos';

/** Na ordem em que passam na tela. */
export const PAINEIS = ['aniversariantes', 'avisos', 'champions', 'eventos'] as const;
export type PainelTv = (typeof PAINEIS)[number];
export const SEGUNDOS = { min: 10, max: 120, padrao: 20 } as const;
export const MAX_AVISO = 200;

/** O que a direção e a secretaria escolhem. */
export type AjustesTv = Record<PainelTv, boolean> & {
  /** Com a idade de quem faz aniversário, alunos e equipe. */
  idade: boolean;
  /** Tempo de cada tela antes de passar para a próxima. */
  segundos: number;
};
export interface DadosAvisoTv {
  texto: string;
  inicio: string;
  /** Vazio: fica até alguém apagar. */
  fim: string;
}
export interface AvisoTv extends DadosAvisoTv {
  id: number;
  por: string;
}

export interface AniversarianteTv {
  dono: DonoFoto;
  id: number;
  /** Só os dois primeiros nomes. */
  nome: string;
  /** Turma do aluno; vazio para a equipe. */
  turma: string;
  emoji: string;
  /** Versão da foto; 0 sem foto ou, no aluno, sem autorização de imagem. */
  foto: number;
  dia: number;
  hoje: boolean;
  /** Quantos anos completa neste ano; `null` quando a escola prefere não mostrar. */
  idade: number | null;
}
export interface EventoTv {
  tipo: TipoEvento;
  titulo: string;
  inicio: string;
  fim: string;
  horaInicio: string;
  horaFim: string;
}

export const PERIODOS = ['1', '2', '3', '4', 'geral'] as const;
export type Periodo = (typeof PERIODOS)[number];
export const trimestreDe = (data: string) =>
  String(Math.ceil(Number(data.slice(5, 7)) / 3)) as Periodo;

export interface TurmaNoPlacar {
  id: number;
  nome: string;
  emoji: string;
  professor: string;
  pontos: number;
  /** Pontos da última semana lançada no período. */
  semana: number;
  /** Empate divide a mesma posição. */
  posicao: number;
}
export interface PessoaNoPlacar {
  nome: string;
  turma: string;
  emoji: string;
  pontos: number;
}
export interface Placar {
  /** Última semana com pontos no período. */
  ate: string | null;
  turmas: TurmaNoPlacar[];
  pessoas: PessoaNoPlacar[];
}
/** Presença e dinâmica do Conversation Club, e nota da Thematic Class. */
export type OrigemDosPontos = 'PRESENCA' | 'VENCEDOR' | 'THEMATIC';
export interface CriterioChampions {
  id: number;
  nome: string;
  pontos: number;
  /** De onde os pontos vêm sozinhos. Sem origem, são lançados à mão. */
  origem?: OrigemDosPontos;
}
/** Tudo o que a tela da recepção mostra, e nada além disso. */
export interface TelaTv {
  hoje: string;
  ajustes: AjustesTv;
  aniversariantes: AniversarianteTv[];
  avisos: Pick<AvisoTv, 'id' | 'texto' | 'inicio'>[];
  eventos: EventoTv[];
  criterios: CriterioChampions[];
  placares: Record<Periodo, Placar>;
}
/** A tela de controle. */
export interface ControleTv {
  ajustes: AjustesTv;
  avisos: AvisoTv[];
}

export interface ItemSemana {
  criterioId: number;
  quantidade: number;
  /** Quem pontuou. Com nomes, a quantidade é o número deles. */
  alunoIds: number[];
}
export interface TurmaDaSemana {
  id: number;
  nome: string;
  emoji: string;
  professor: string;
  alunos: { id: number; nome: string }[];
  itens: (ItemSemana & { pontos: number })[];
  /**
   * Os critérios que nesta turma pontuam sozinhos, com o que veio na semana.
   * `pontos` já é o total. Os outros são lançados à mão.
   */
  automaticos: { criterioId: number; quantidade: number; pontos: number }[];
}
/** Uma linha do histórico: o que deu pontos, a quem e quanto. */
export interface PontoNoHistorico {
  /** Dia do encontro ou da Thematic Class. No lançamento à mão, a segunda-feira da semana. */
  data: string;
  turmaId: number;
  turma: string;
  emoji: string;
  criterioId: number;
  /** Vazio se a forma de pontuar foi removida. */
  criterio: string;
  /** O tipo da forma de pontuar; `null` nas que a escola criou. */
  tipo: OrigemDosPontos | null;
  origem: 'CLUBE' | 'THEMATIC' | 'A_MAO';
  tema: string;
  /** Quem lançou à mão. */
  por: string;
  /** Endereço da origem, quando a pessoa pode abrir. */
  rota: string | null;
  alunos: string[];
  quantidade: number;
  cada: number;
  total: number;
}
export interface HistoricoChampions {
  /** Do período, com o mesmo total da classificação. */
  turmas: { id: number; nome: string; emoji: string; pontos: number }[];
  itens: PontoNoHistorico[];
}
export interface SemanaChampions {
  /** Segunda-feira. */
  semana: string;
  criterios: CriterioChampions[];
  turmas: TurmaDaSemana[];
  /** Classificação do trimestre de hoje. */
  placar: Placar;
}
