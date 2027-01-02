import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/** Dinheiro anda sempre em centavos inteiros. "1.350,00", "350,5" e "350" valem; o resto é `null`. */
export function lerReais(texto: string): number | null {
  const v = texto.replace(/R\$|\s/g, '');
  if (!/^(\d{1,3}(\.\d{3})+|\d{1,6})(,\d{1,2})?$/.test(v)) return null;
  const [inteiro, centavos = ''] = v.replaceAll('.', '').split(',');
  return Number(inteiro) * 100 + Number(centavos.padEnd(2, '0'));
}
/** Sempre no formato do Brasil: o contrato é em português, qualquer que seja o idioma da tela. */
export const reais = (centavos: number): string =>
  (centavos / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const validaReais =
  (minimo = 0): ValidatorFn =>
  (c: AbstractControl<string>): ValidationErrors | null => {
    const v = lerReais(c.value);
    return v !== null && v >= minimo ? null : { reais: true };
  };
