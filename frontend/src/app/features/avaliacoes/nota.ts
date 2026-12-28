import { inject, Pipe, PipeTransform } from '@angular/core';
import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import { PreferenciasService } from '../../core/preferencias.service';

/** "22,5" no idioma da pessoa. Sem nota, um traço: não é zero. */
@Pipe({ name: 'nota', pure: false })
export class NotaPipe implements PipeTransform {
  private readonly preferencias = inject(PreferenciasService).atual;

  transform(v: number | null | undefined): string {
    return v === null || v === undefined
      ? '–'
      : v.toLocaleString(this.preferencias().idioma, {
          maximumFractionDigits: 2,
          useGrouping: false,
        });
  }
}

/** Aceita vírgula ou ponto, até duas casas. Vazio é `null`; texto que não é número, `undefined`. */
export function lerNota(texto: string): number | null | undefined {
  const v = texto.trim();
  if (!v) return null;
  return /^\d{1,4}([.,]\d{1,2})?$/.test(v) ? Number(v.replace(',', '.')) : undefined;
}
export const validaNota =
  (maximo: number, minimo = 0): ValidatorFn =>
  (c: AbstractControl<string>): ValidationErrors | null => {
    const v = lerNota(c.value);
    return v === null || (v !== undefined && v >= minimo && v <= maximo) ? null : { nota: true };
  };
