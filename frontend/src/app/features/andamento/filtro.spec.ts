import { describe, expect, it } from 'vitest';
import { Andamento, filtrar, opcoes } from './modelos';

const turma = (nome: string, livroId: number, professor: string, feitas: number) =>
  ({ nome, livroId, livro: `Livro ${livroId}`, professor, feitas }) as Andamento;
const LISTA = [
  turma('Peru', 10, 'Bia', 30),
  turma('Chile', 2, 'Ana', 80),
  turma('Brasil', 2, 'Bia', 30),
  turma('Itália', 10, 'Ana', 0),
];
const ver = (f: Partial<Parameters<typeof filtrar>[1]>) =>
  filtrar(LISTA, { livroId: 0, professor: '', ordem: 'az', ...f }).map((a) => a.nome);

describe('filtro do andamento no livro', () => {
  it('o padrão mostra todas como vieram', () => {
    expect(ver({ ordem: 'todos' })).toEqual(['Peru', 'Chile', 'Brasil', 'Itália']);
  });
  it('ordem alfabética, de A a Z e de Z a A', () => {
    expect(ver({ ordem: 'az' })).toEqual(['Brasil', 'Chile', 'Itália', 'Peru']);
    expect(ver({ ordem: 'za' })).toEqual(['Peru', 'Itália', 'Chile', 'Brasil']);
  });
  it('mais e menos páginas; empate pelo nome', () => {
    expect(ver({ ordem: 'mais' })).toEqual(['Chile', 'Brasil', 'Peru', 'Itália']);
    expect(ver({ ordem: 'menos' })).toEqual(['Itália', 'Brasil', 'Peru', 'Chile']);
  });
  it('livro e professor valem juntos', () => {
    expect(ver({ livroId: 2 })).toEqual(['Brasil', 'Chile']);
    expect(ver({ professor: 'Ana' })).toEqual(['Chile', 'Itália']);
    expect(ver({ livroId: 2, professor: 'Ana' })).toEqual(['Chile']);
  });
  it('não muda a lista recebida', () => {
    ver({ ordem: 'mais' });
    expect(LISTA[0].nome).toBe('Peru');
  });
  it('oferece cada livro e professor uma vez, em ordem', () => {
    expect(opcoes(LISTA)).toEqual({
      livros: [
        { id: 2, nome: 'Livro 2' },
        { id: 10, nome: 'Livro 10' },
      ],
      professores: ['Ana', 'Bia'],
    });
  });
});
