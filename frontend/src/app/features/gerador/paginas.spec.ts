import { escreverPaginas, intervalo, lerPaginas } from './paginas';

describe('páginas do livro', () => {
  it('lê páginas soltas, intervalos e repetidas, em ordem', () => {
    expect(lerPaginas('8, 1; 3 5-7', 10)).toEqual([1, 3, 5, 6, 7, 8]);
    expect(lerPaginas('5 a 7, 6', 10)).toEqual([5, 6, 7]);
    expect(lerPaginas('', 10)).toEqual([]);
  });
  it('recusa o que não é página do livro', () => {
    for (const t of ['0', '11', '8-12', '7-3', 'x', '1-', '1.5'])
      expect(lerPaginas(t, 10)).toBeNull();
  });
  it('separa pares e ímpares dentro do intervalo', () => {
    expect(intervalo(3, 8, 'pares')).toEqual([4, 6, 8]);
    expect(intervalo(3, 8, 'impares')).toEqual([3, 5, 7]);
    expect(intervalo(8, 3)).toEqual([]);
  });
  it('escreve de volta o que leu', () => {
    expect(escreverPaginas([7, 1, 5, 6, 3, 9, 10])).toBe('1, 3, 5-7, 9, 10');
    expect(lerPaginas(escreverPaginas([1, 2, 3, 5]), 9)).toEqual([1, 2, 3, 5]);
  });
});
