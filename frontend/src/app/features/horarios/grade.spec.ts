import { blocosDoDia, limites } from './grade';

const item = (inicio: string, fim: string, dia = 1) => ({ horarios: [{ dia, inicio, fim }] });

describe('grade de horários', () => {
  it('cobre da primeira à última aula em horas cheias', () => {
    expect(limites([])).toEqual([8, 18]);
    expect(
      limites([item('10:30', '11:15').horarios[0], item('19:00', '20:30').horarios[0]]),
    ).toEqual([10, 21]);
  });
  it('põe lado a lado só o que ocorre ao mesmo tempo', () => {
    const r = blocosDoDia(
      [
        item('14:00', '15:30'),
        item('15:00', '16:00'),
        item('15:30', '17:00'),
        item('17:00', '18:00'),
        item('09:00', '10:00', 2),
      ],
      1,
      14,
    );
    expect(r.map((b) => [b.topo, b.altura, b.faixa, b.faixas])).toEqual([
      [0, 1.5, 0, 2],
      [1, 1, 1, 2],
      [1.5, 1.5, 0, 2],
      [3, 1, 0, 1],
    ]);
  });
});
