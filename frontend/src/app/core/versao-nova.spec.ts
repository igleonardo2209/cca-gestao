import { abrirVersaoNova } from './versao-nova';

describe('sistema atualizado com a página aberta', () => {
  beforeEach(() => sessionStorage.clear());
  const falha = (m: string) => ({ error: new TypeError(m), url: '/turmas' });

  it.each([
    'Failed to fetch dynamically imported module: https://x/chunk.js',
    'Importing a module script failed.',
    'error loading dynamically imported module: https://x/chunk.js',
  ])('recarrega na tela pedida, uma vez só: %s', (m) => {
    const idas: string[] = [];
    const ir = (u: string) => idas.push(u);
    expect(abrirVersaoNova(falha(m), ir, 100_000)).toBe(true);
    expect(abrirVersaoNova(falha(m), ir, 110_000)).toBe(false);
    expect(abrirVersaoNova(falha(m), ir, 140_000)).toBe(true);
    expect(idas).toEqual(['/turmas', '/turmas']);
  });
  it('não recarrega por outro erro', () => {
    const ir = () => {
      throw Error('não devia');
    };
    expect(abrirVersaoNova(falha('x is undefined'), ir)).toBe(false);
  });
});
