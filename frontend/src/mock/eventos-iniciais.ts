import { hojeIso, somarDias } from '../app/shared/formatos';
import type { EventoGravado } from './calendario';

/** Feriados nacionais de data fixa. Os móveis e os da cidade, a escola cadastra. */
const FERIADOS: [string, string][] = [
  ['01-01', 'Confraternização Universal'],
  ['04-21', 'Tiradentes'],
  ['05-01', 'Dia do Trabalho'],
  ['09-07', 'Independência do Brasil'],
  ['10-12', 'Nossa Senhora Aparecida'],
  ['11-02', 'Finados'],
  ['11-15', 'Proclamação da República'],
  ['11-20', 'Dia da Consciência Negra'],
  ['12-25', 'Natal'],
];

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
    ...[ano, ano + 1].flatMap((a) =>
      FERIADOS.map(([dia, titulo]) => evento({ tipo: 'FERIADO', titulo, inicio: `${a}-${dia}` })),
    ),
    ...[ano, ano + 1].map((a) =>
      evento({
        tipo: 'RECESSO',
        titulo: 'Recesso de julho',
        inicio: `${a}-07-12`,
        fim: `${a}-07-24`,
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
    evento({
      tipo: 'CHAMPIONS',
      titulo: 'CCA Champions: abertura da temporada',
      inicio: em(12),
      fim: em(14),
    }),
  ].map((e, i) => ({ ...e, id: i + 1, por: 'Lívia Rocha', em: `${em(-10)}T15:00:00.000Z` }));
}
