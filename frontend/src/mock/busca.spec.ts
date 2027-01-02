import { beforeEach, expect, it } from 'vitest';
import { GrupoAchado } from '../app/core/modelos';
import { responder } from './api-simulada';
import { Banco, bancoDeExemplos } from './dados';

let b: Banco;
const entrar = (conta: string) =>
  responder(b, 'POST', '/api/sessao', { email: `${conta}@demo.example`, senha: 'demo-cca-2027' });
const achar = (termo: string) => responder(b, 'POST', '/api/busca', { termo }) as GrupoAchado[];
const textos = (termo: string) => achar(termo).flatMap((g) => g.itens.map((i) => i.texto));

beforeEach(() => (b = bancoDeExemplos()));

it('acha pelo começo do nome, no máximo cinco por grupo', () => {
  entrar('direcao');
  expect(textos('gabriela')).toEqual(['Gabriela Souto']);
  expect(textos('souto')).toEqual([]);
  expect(textos('g')).toEqual([]);
  for (const g of achar('ma')) expect(g.itens.length).toBeLessThanOrEqual(5);
  expect(Object.keys(achar('gabriela')[0].itens[0])).toEqual(['texto', 'detalhe', 'rota']);
});

it('só mostra o que a pessoa pode ver', () => {
  entrar('professor');
  const seus = (responder(b, 'GET', '/api/alunos', null) as { id: number }[]).map((a) => a.id);
  const alheio = b.alunos.find((a) => !seus.includes(a.id))!.nome;
  expect(textos(alheio)).toEqual([]);
  entrar('direcao');
  expect(textos(alheio)).toContain(alheio);
  entrar('professor');
  expect(textos('colombia')).toEqual(['Colômbia']);
});
