import { Anexo } from '../../shared/anexos.service';
import { somarDias } from '../../shared/formatos';

export const TIPOS_EVENTO = [
  'FERIADO',
  'RECESSO',
  'THEMATIC',
  'COMEMORACAO',
  'REUNIAO_PAIS',
  'REUNIAO_PEDAGOGICA',
  'PRAZO',
  'CHAMPIONS',
  'OUTRO',
] as const;
/** Início e fim do ano letivo vêm do cadastro de anos; não são gravados como evento. */
export type TipoEvento = (typeof TIPOS_EVENTO)[number] | 'INICIO_ANO' | 'FIM_ANO';
export const TODOS_TIPOS: TipoEvento[] = ['INICIO_ANO', 'FIM_ANO', ...TIPOS_EVENTO];
/** Nestes dias não se espera aula. */
export const semAula = (tipo: string): boolean => tipo === 'FERIADO' || tipo === 'RECESSO';

export interface TurmaDoEvento {
  id: number;
  nome: string;
  emoji: string;
  idioma: string;
}
export interface Evento {
  /** `null` no início e no fim do ano letivo. */
  id: number | null;
  tipo: TipoEvento;
  titulo: string;
  descricao: string;
  inicio: string;
  fim: string;
  /** Vazias no evento de dia inteiro. */
  horaInicio: string;
  horaFim: string;
  /** De toda a escola. Senão, `turmas` traz as que a pessoa pode ver. */
  geral: boolean;
  turmas: TurmaDoEvento[];
  anexos: Anexo[];
  por: string;
  em: string;
}
export interface DadosEvento {
  tipo: TipoEvento;
  titulo: string;
  descricao: string;
  inicio: string;
  fim: string;
  horaInicio: string;
  horaFim: string;
  /** Vazia: evento geral. */
  turmaIds: number[];
  anexoIds: number[];
}

export const VISOES = ['mes', 'semana', 'dia', 'lista'] as const;
export type Visao = (typeof VISOES)[number];

export interface DiaDoCalendario {
  data: string;
  /** Falso nos dias dos meses vizinhos, que completam as semanas. */
  noMes: boolean;
  eventos: Evento[];
}

export const segunda = (data: string): string =>
  somarDias(data, -((new Date(`${data}T00:00:00Z`).getUTCDay() + 6) % 7));
export const inicioDoMes = (data: string): string => `${data.slice(0, 7)}-01`;
/** Primeiro dia do mês que fica `n` meses depois. */
export function somarMeses(data: string, n: number): string {
  const d = new Date(`${inicioDoMes(data)}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 10);
}
export const fimDoMes = (data: string): string => somarDias(somarMeses(data, 1), -1);

/** Dias que a visão mostra. O mês vai de segunda a domingo, com as semanas inteiras. */
export function intervalo(visao: Visao, data: string): { de: string; ate: string } {
  if (visao === 'dia') return { de: data, ate: data };
  if (visao === 'semana') return { de: segunda(data), ate: somarDias(segunda(data), 6) };
  const [de, ate] = [inicioDoMes(data), fimDoMes(data)];
  return visao === 'lista' ? { de, ate } : { de: segunda(de), ate: somarDias(segunda(ate), 6) };
}

/** Evento de vários dias aparece em cada um deles. Os de dia inteiro vêm antes. */
export function porDia(eventos: Evento[], de: string, ate: string, mes: string): DiaDoCalendario[] {
  const dias: DiaDoCalendario[] = [];
  for (let data = de; data <= ate; data = somarDias(data, 1))
    dias.push({
      data,
      noMes: data.slice(0, 7) === mes.slice(0, 7),
      eventos: eventos.filter((e) => e.inicio <= data && e.fim >= data),
    });
  return dias;
}
