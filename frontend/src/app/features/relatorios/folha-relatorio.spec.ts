import { repartir } from './folha-relatorio';

describe('páginas do relatório', () => {
  it('cabe tudo em uma', () => expect(repartir([10, 10, 10], 30, 50)).toEqual([0]));
  it('a primeira tem menos espaço que as outras', () =>
    expect(repartir(Array(9).fill(10), 30, 40)).toEqual([0, 3, 7]));
  it('linha maior que a página não se perde nem abre página vazia', () => {
    expect(repartir([90, 10], 30, 40)).toEqual([0, 1]);
    expect(repartir([10, 90, 10], 30, 40)).toEqual([0, 1, 2]);
  });
});
