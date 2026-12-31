import { PAISES, paisesLivres } from './paises';

describe('países sugeridos para o nome da turma', () => {
  it('195 países, sem repetir, em ordem alfabética e com a bandeira', () => {
    expect(new Set(PAISES.map((p) => p.nome)).size).toBe(195);
    expect(new Set(PAISES.map((p) => p.bandeira)).size).toBe(195);
    expect(PAISES.find((p) => p.nome === 'Brasil')?.bandeira).toBe('🇧🇷');
    const nomes = PAISES.map((p) => p.nome);
    expect(nomes).toEqual([...nomes].sort((a, b) => a.localeCompare(b, 'pt-BR')));
  });

  it('tira os que já são nome de turma, sem ligar para acento, maiúscula e espaço', () => {
    const livres = paisesLivres([
      { nome: 'colombia' },
      { nome: ' Nova  Zelândia ' },
      { nome: 'X' },
    ]);
    expect(livres).toHaveLength(193);
    expect(livres.some((p) => ['Colômbia', 'Nova Zelândia'].includes(p.nome))).toBe(false);
  });
});
