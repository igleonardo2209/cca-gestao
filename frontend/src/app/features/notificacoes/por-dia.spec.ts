import { Notificacao } from './modelos';
import { porDia } from './por-dia';

const em = (dia: number, hora = 12) =>
  ({ id: dia * 100 + hora, em: new Date(2027, 2, dia, hora).toISOString() }) as Notificacao;

describe('notificações por dia', () => {
  it('separa hoje, ontem, os últimos 7 dias e antes, no horário da pessoa', () => {
    const itens = [em(10, 23), em(10, 0), em(9, 23), em(8), em(4), em(3)];
    expect(porDia(itens, '2027-03-10').map((g) => [g.nome, g.itens.length])).toEqual([
      ['HOJE', 2],
      ['ONTEM', 1],
      ['SEMANA', 2],
      ['ANTES', 1],
    ]);
  });
  it('não mostra grupo vazio', () => {
    expect(porDia([em(9)], '2027-03-10').map((g) => g.nome)).toEqual(['ONTEM']);
    expect(porDia([], '2027-03-10')).toEqual([]);
  });
});
