import { FormControl } from '@angular/forms';
import { lerNota, validaNota } from './nota';

describe('nota digitada', () => {
  it('aceita vírgula ou ponto, até duas casas', () => {
    expect(['22,5', '22.5', ' 7 ', '0', '9,25'].map(lerNota)).toEqual([22.5, 22.5, 7, 0, 9.25]);
    expect(lerNota('')).toBeNull();
    expect(['-1', '7,555', 'abc', '7,', '1e2'].map(lerNota)).toEqual(Array(5).fill(undefined));
  });
  it('respeita o máximo da avaliação', () => {
    const valida = (v: string) => validaNota(25)(new FormControl(v));
    expect([valida('25'), valida('')]).toEqual([null, null]);
    expect([valida('25,01'), valida('x')]).toEqual([{ nota: true }, { nota: true }]);
  });
});
