import { saudacao } from './saudacao';

describe('saudação do dashboard', () => {
  it.each([
    [0, 'boa_noite'],
    [4, 'boa_noite'],
    [5, 'bom_dia'],
    [11, 'bom_dia'],
    [12, 'boa_tarde'],
    [17, 'boa_tarde'],
    [18, 'boa_noite'],
    [23, 'boa_noite'],
  ])('às %i horas: %s', (hora, texto) => {
    expect(saudacao(hora)).toBe(texto);
  });
});
