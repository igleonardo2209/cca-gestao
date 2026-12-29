import { somarDias } from '../../shared/formatos';
import { EventoFolha, Periodo, TipoFolha } from './folhas/base';
import { TurmaDoGerador } from './modelos';

/** Quais campos cada documento usa. O resto some da tela. */
export type Parte =
  | 'periodo'
  | 'ano'
  | 'dias'
  | 'semAula'
  | 'temas'
  | 'data'
  | 'turma'
  | 'professor'
  | 'horario'
  | 'alunos'
  | 'aula'
  | 'lista';
export const PARTES: Record<TipoFolha, Parte[]> = {
  p: ['periodo', 'ano', 'dias', 'semAula', 'turma', 'professor', 'horario', 'alunos'],
  tc: ['data', 'professor', 'horario'],
  d: ['periodo', 'ano', 'dias', 'semAula', 'temas', 'turma', 'professor', 'horario'],
  n: ['ano', 'dias', 'turma', 'professor', 'alunos'],
  ng: ['ano', 'dias', 'turma', 'professor', 'alunos'],
  t: ['ano', 'dias', 'turma', 'professor', 'alunos'],
  au: ['aula'],
  m: ['lista'],
  lv: ['lista'],
  cal: ['ano'],
};

/** Depois da última aula do ano, o que se prepara é o ano seguinte. */
export function periodoAtual(hoje: string): { ano: number; periodo: Periodo } {
  const ano = Number(hoje.slice(0, 4));
  if (hoje > `${ano}-12-11`) return { ano: ano + 1, periodo: 's1' };
  return { ano, periodo: hoje < `${ano}-08-01` ? 's1' : 's2' };
}

/** Segunda é 0 na folha e 1 na turma. Domingo não existe na folha. */
export const diasDaTurma = (t: TurmaDoGerador): number[] =>
  [...new Set(t.horarios.map((h) => h.dia - 1))].filter((d) => d >= 0 && d < 6).sort();
export const horarioDaTurma = (t: TurmaDoGerador): string =>
  [...new Set(t.horarios.map((h) => `${h.inicio} - ${h.fim}`))].join(' / ');

/** Feriados e recesso que tocam o período. */
export const pausas = (eventos: EventoFolha[], de: string, ate: string): EventoFolha[] =>
  eventos
    .filter((e) => (e.tipo === 'fe' || e.tipo === 're') && e.inicio <= ate && e.fim >= de)
    .sort((a, b) => a.inicio.localeCompare(b.inicio));
/** Os dias dos eventos, um por um, só dentro do período. */
export function diasDosEventos(eventos: EventoFolha[], de: string, ate: string): string[] {
  const dias = new Set<string>();
  for (const e of eventos)
    for (let d = e.inicio > de ? e.inicio : de; d <= e.fim && d <= ate; d = somarDias(d, 1))
      dias.add(d);
  return [...dias];
}

/** O calendário impresso segue o idioma da folha. Evento que a escola criou sai como ela escreveu. */
const NOMES: Record<string, [string, string]> = {
  'Confraternização Universal': ["New Year's Day", 'Año Nuevo'],
  Carnaval: ['Carnival', 'Carnaval'],
  'Sexta-feira Santa': ['Good Friday', 'Viernes Santo'],
  Tiradentes: ['Tiradentes', 'Tiradentes'],
  'Tiradentes e Aniversário de Brasília': ['Tiradentes / Brasília Day', 'Tiradentes / Brasilia'],
  'Dia do Trabalho': ['Labor Day', 'Día del Trabajo'],
  'Corpus Christi': ['Corpus Christi', 'Corpus Christi'],
  'Independência do Brasil': ['Independence Day', 'Independencia de Brasil'],
  'Nossa Senhora Aparecida': ['Our Lady Aparecida', 'N. S. Aparecida'],
  Finados: ["All Souls' Day", 'Difuntos'],
  'Proclamação da República': ['Republic Day', 'Proclamación de la República'],
  'Dia da Consciência Negra': ['Black Awareness Day', 'Conciencia Negra'],
  'Dia do Evangélico (DF)': ['Evangelical Day (DF)', 'Día del Evangélico (DF)'],
  Natal: ['Christmas', 'Navidad'],
  'Recesso de julho': ['July break', 'Receso de julio'],
};
export const traduzirEventos = (eventos: EventoFolha[], lang: 'en' | 'es'): EventoFolha[] =>
  eventos.map((e) => ({ ...e, nome: NOMES[e.nome]?.[lang === 'en' ? 0 : 1] ?? e.nome }));
