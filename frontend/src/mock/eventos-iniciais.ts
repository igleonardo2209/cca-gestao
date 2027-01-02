import { hojeIso, somarDias } from '../app/shared/formatos';
import type { EventoGravado } from './calendario';

/** Feriados de data fixa da lista da escola: os nacionais e os do Distrito Federal. */
const FERIADOS: [string, string][] = [
  ['01-01', 'Confraternização Universal'],
  ['04-21', 'Tiradentes e Aniversário de Brasília'],
  ['05-01', 'Dia do Trabalho'],
  ['09-07', 'Independência do Brasil'],
  ['10-12', 'Nossa Senhora Aparecida'],
  ['11-02', 'Finados'],
  ['11-15', 'Proclamação da República'],
  ['11-20', 'Dia da Consciência Negra'],
  ['11-30', 'Dia do Evangélico (DF)'],
  ['12-25', 'Natal'],
];
/** Os que mudam de data, contados em dias a partir da Páscoa. */
const MOVEIS: [number, string][] = [
  [-48, 'Carnaval'],
  [-47, 'Carnaval'],
  [-2, 'Sexta-feira Santa'],
  [60, 'Corpus Christi'],
];
/** Domingo de Páscoa no calendário gregoriano (algoritmo de Meeus). */
function pascoa(ano: number): string {
  const [a, b, c] = [ano % 19, Math.floor(ano / 100), ano % 100];
  const g = Math.floor((8 * b + 13) / 25);
  const h = (19 * a + b - Math.floor(b / 4) - g + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  const dois = (v: number) => String(v).padStart(2, '0');
  return `${ano}-${dois(Math.floor(n / 31))}-${dois((n % 31) + 1)}`;
}
export const feriadosDe = (ano: number): { inicio: string; titulo: string }[] =>
  [
    ...FERIADOS.map(([dia, titulo]) => ({ inicio: `${ano}-${dia}`, titulo })),
    ...MOVEIS.map(([n, titulo]) => ({ inicio: somarDias(pascoa(ano), n), titulo })),
  ].sort((x, y) => x.inicio.localeCompare(y.inicio));
export const RECESSO = { titulo: 'Recesso de julho', inicio: '07-04', fim: '07-31' };

export function eventosIniciais(): EventoGravado[] {
  const hoje = hojeIso();
  const ano = Number(hoje.slice(0, 4));
  const em = (dias: number) => somarDias(hoje, dias);
  const evento = (
    e: Partial<EventoGravado> & Pick<EventoGravado, 'tipo' | 'titulo' | 'inicio'>,
  ) => ({
    descricao: '',
    fim: e.inicio,
    horaInicio: '',
    horaFim: '',
    turmaIds: [],
    anexoIds: [],
    ...e,
  });
  return [
    ...[ano, ano + 1].flatMap((a) => feriadosDe(a).map((f) => evento({ tipo: 'FERIADO', ...f }))),
    ...[ano, ano + 1].map((a) =>
      evento({
        tipo: 'RECESSO',
        titulo: RECESSO.titulo,
        inicio: `${a}-${RECESSO.inicio}`,
        fim: `${a}-${RECESSO.fim}`,
      }),
    ),
    evento({
      tipo: 'REUNIAO_PEDAGOGICA',
      titulo: 'Reunião pedagógica',
      inicio: em(2),
      horaInicio: '12:00',
      horaFim: '13:00',
    }),
    evento({
      tipo: 'THEMATIC',
      titulo: 'Thematic Class: Food around the world',
      descricao: 'Cada aluno traz uma receita escrita em inglês.',
      inicio: em(5),
      horaInicio: '14:00',
      horaFim: '15:30',
      turmaIds: [1],
    }),
    evento({
      tipo: 'THEMATIC',
      titulo: 'Clase temática: Fiestas de España',
      inicio: em(7),
      horaInicio: '08:00',
      horaFim: '09:30',
      turmaIds: [5],
    }),
    evento({
      tipo: 'REUNIAO_PAIS',
      titulo: 'Reunião de pais e responsáveis',
      inicio: em(9),
      horaInicio: '18:30',
      horaFim: '20:00',
    }),
  ].map((e, i) => ({ ...e, id: i + 1, por: 'Lívia Rocha', em: `${em(-10)}T15:00:00.000Z` }));
}

/** Quem já usava a demonstração ganha os feriados que faltam. O que alguém mudou fica como está. */
export function completarFeriados(eventos: EventoGravado[]): void {
  for (const e of eventos)
    if (e.titulo === RECESSO.titulo && /-07-12$/.test(e.inicio) && /-07-24$/.test(e.fim)) {
      e.inicio = `${e.inicio.slice(0, 4)}-${RECESSO.inicio}`;
      e.fim = `${e.fim.slice(0, 4)}-${RECESSO.fim}`;
    }
  const anos = new Set(
    eventos.filter((e) => e.tipo === 'FERIADO').map((e) => Number(e.inicio.slice(0, 4))),
  );
  for (const f of [...anos].flatMap(feriadosDe))
    if (!eventos.some((e) => e.tipo === 'FERIADO' && e.inicio <= f.inicio && e.fim >= f.inicio))
      eventos.push({
        ...f,
        tipo: 'FERIADO',
        id: Math.max(0, ...eventos.map((e) => e.id)) + 1,
        descricao: '',
        fim: f.inicio,
        horaInicio: '',
        horaFim: '',
        turmaIds: [],
        anexoIds: [],
        por: 'Lívia Rocha',
        em: new Date().toISOString(),
      });
}
