import { aulasDe, diasComAula, emLinhas } from './organizar';

const turma = (nome: string, professor: string, ...horarios: [number, string, string][]) => ({
  nome,
  professor,
  horarios: horarios.map(([dia, inicio, fim]) => ({ dia, inicio, fim })),
});
const turmas = [
  turma('Turma 10', 'Bia', [1, '14:00', '15:30'], [3, '14:00', '15:30']),
  turma('Turma 2', 'Ana', [1, '14:00', '15:30'], [6, '09:00', '10:00']),
  turma('Sem horário', 'Ana'),
];

describe('aulas da semana', () => {
  it('traz todas as aulas, por hora e por nome, sem perder as do mesmo horário', () => {
    expect(aulasDe(turmas).map((a) => [a.dia, a.inicio, a.item.nome])).toEqual([
      [6, '09:00', 'Turma 2'],
      [1, '14:00', 'Turma 2'],
      [1, '14:00', 'Turma 10'],
      [3, '14:00', 'Turma 10'],
    ]);
  });
  it('mostra o sábado só quando há aula', () => {
    expect(diasComAula(aulasDe(turmas))).toEqual([1, 2, 3, 4, 5, 6]);
    expect(diasComAula(aulasDe([turmas[0]]))).toEqual([1, 2, 3, 4, 5]);
  });
  it('separa em linhas por hora ou por professor', () => {
    const aulas = aulasDe(turmas);
    const n = (chave: (a: (typeof aulas)[number]) => string) =>
      emLinhas(aulas, [1, 3, 6], chave).map((l) => [l.id, ...l.dias.map((d) => d.length)]);
    expect(n((a) => a.inicio)).toEqual([
      ['09:00', 0, 0, 1],
      ['14:00', 2, 1, 0],
    ]);
    expect(n((a) => a.item.professor)).toEqual([
      ['Ana', 1, 0, 1],
      ['Bia', 1, 1, 0],
    ]);
  });
});
