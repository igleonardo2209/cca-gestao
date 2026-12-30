import { buscar, comecaCom, palavras, telefones } from './buscar';

const pessoas = [
  { nome: 'João Cardoso', turma: 'Canadá', codigo: 'CCA0002' },
  { nome: 'Cauã Pires', turma: 'Peru', codigo: 'CCA0003' },
  { nome: 'Caio Mendes', turma: 'Peru', codigo: 'CCA0001' },
  { nome: 'Érica Souto', turma: 'Chile', codigo: 'CCA0004' },
];
const achar = (termo: string) =>
  buscar(
    pessoas,
    termo,
    (x) => x.nome,
    (x) => [x.turma, x.codigo],
  ).map((x) => x.nome.split(' ')[0]);

describe('regra única das buscas', () => {
  it('mostra só nomes que começam com as letras, mesmo havendo turma ou sobrenome igual', () => {
    expect(achar('ca')).toEqual(['Caio', 'Cauã']);
    expect(achar('CAU')).toEqual(['Cauã']);
    expect(achar(' erica  sou ')).toEqual(['Érica']);
    expect(achar('')).toHaveLength(4);
  });
  it('sem nome que comece assim, vale o começo dos outros campos, nunca o sobrenome', () => {
    expect(achar('per')).toEqual(['Cauã', 'Caio']);
    expect(achar('cca0004')).toEqual(['Érica']);
    expect(achar('souto')).toEqual([]);
    expect(achar('eru')).toEqual([]);
  });
  it('telefone vale com ou sem DDD e pontuação; título, pelo começo de uma palavra', () => {
    const t = telefones('11900009876', '(11) 90000-9876');
    for (const v of ['11900', '90000', '(11) 9', '90000-98'])
      expect(
        t.some((x) => comecaCom(x, v)),
        v,
      ).toBe(true);
    expect(palavras('Falta de energia, amanhã')).toContain('energia');
  });
});
