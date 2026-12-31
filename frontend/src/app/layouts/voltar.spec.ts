import { describe, expect, it } from 'vitest';
import { registrar } from './voltar';

const passar = (...urls: string[]) => urls.reduce((l, u) => registrar(l, u), [] as string[]);

describe('páginas visitadas', () => {
  it('guarda a ordem', () => {
    expect(passar('/dashboard', '/alunos', '/alunos/5')).toEqual([
      '/dashboard',
      '/alunos',
      '/alunos/5',
    ]);
  });
  it('mudar o filtro não conta como outra página, e o filtro fica guardado', () => {
    expect(passar('/dashboard', '/alunos', '/alunos?busca=a', '/alunos/5')).toEqual([
      '/dashboard',
      '/alunos?busca=a',
      '/alunos/5',
    ]);
  });
  it('salvar um cadastro tira o formulário do caminho', () => {
    const l = passar('/alunos', '/alunos/novo');
    expect(registrar(l, '/alunos/9', true)).toEqual(['/alunos', '/alunos/9']);
  });
  it('salvar uma edição volta à ficha sem repetir', () => {
    const l = passar('/alunos', '/alunos/9', '/alunos/9/editar');
    expect(registrar(l, '/alunos/9', true)).toEqual(['/alunos', '/alunos/9']);
  });
  it('voltar à anterior não deixa ir e vir entre as mesmas duas', () => {
    expect(passar('/dashboard', '/alunos', '/alunos/5', '/alunos')).toEqual([
      '/dashboard',
      '/alunos',
    ]);
  });
  it('não cresce sem fim', () => {
    const l = passar(...Array.from({ length: 80 }, (_, i) => `/alunos/${i}`));
    expect(l).toHaveLength(50);
    expect(l.at(-1)).toBe('/alunos/79');
  });
});
