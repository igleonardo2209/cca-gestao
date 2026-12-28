import { Directive, ElementRef, inject, input, Pipe, PipeTransform } from '@angular/core';
import { AbstractControl, NgControl, ValidationErrors } from '@angular/forms';
import { PreferenciasService } from '../core/preferencias.service';

export const soDigitos = (v: string | null | undefined): string => (v ?? '').replace(/\D/g, '');

export const simplificar = (v: unknown): string =>
  String(v ?? '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

export function cpfValido(v: string): boolean {
  if (!/^\d{11}$/.test(v) || /^(\d)\1+$/.test(v)) return false;
  return [9, 10].every((n) => {
    const soma = [...v.slice(0, n)].reduce((s, d, i) => s + Number(d) * (n + 1 - i), 0);
    return ((soma * 10) % 11) % 10 === Number(v[n]);
  });
}

/** Desde 2026 o CNPJ pode ter letras; os dois últimos continuam sendo números. */
export const limparCnpj = (v: string | null | undefined): string =>
  (v ?? '').toUpperCase().replace(/[^0-9A-Z]/g, '');
export function cnpjValido(v: string): boolean {
  if (!/^[0-9A-Z]{12}\d{2}$/.test(v) || /^(.)\1+$/.test(v)) return false;
  return [12, 13].every((n) => {
    const soma = [...v.slice(0, n)].reduce(
      (s, c, i) => s + (c.charCodeAt(0) - 48) * (((n - 1 - i) % 8) + 2),
      0,
    );
    const resto = soma % 11;
    return (resto < 2 ? 0 : 11 - resto) === Number(v[n]);
  });
}

export type Mascara = 'cpf' | 'cnpj' | 'telefone' | 'cep';
/** Aceita valores parciais, para formatar enquanto a pessoa digita. */
export function mascarar(tipo: Mascara, valor: string | null | undefined): string {
  if (tipo === 'cnpj')
    return limparCnpj(valor)
      .slice(0, 14)
      .replace(/^(.{2})(.)/, '$1.$2')
      .replace(/^(.{6})(.)/, '$1.$2')
      .replace(/^(.{10})(.)/, '$1/$2')
      .replace(/^(.{15})(.)/, '$1-$2');
  const d = soDigitos(valor);
  if (tipo === 'cep') return d.slice(0, 8).replace(/^(\d{5})(\d)/, '$1-$2');
  if (tipo === 'cpf')
    return d
      .slice(0, 11)
      .replace(/^(\d{3})(\d)/, '$1.$2')
      .replace(/^(.{7})(\d)/, '$1.$2')
      .replace(/^(.{11})(\d)/, '$1-$2');
  const t = d.slice(0, 11);
  if (t.length < 3) return t;
  const corte = t.length > 10 ? 7 : 6;
  return `(${t.slice(0, 2)}) ${t.slice(2, corte)}${t.length > corte ? `-${t.slice(corte)}` : ''}`;
}

/** Datas de negócio são texto AAAA-MM-DD, sem fuso horário. */
export function hojeIso(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
/** Soma dias a uma data AAAA-MM-DD. */
export const somarDias = (data: string, dias: number): string => {
  const d = new Date(`${data}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
};
export function dataValida(v: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v && v >= '1900-01-01';
}
export function idade(nascimento: string, hoje = hojeIso()): number {
  return (
    Number(hoje.slice(0, 4)) -
    Number(nascimento.slice(0, 4)) -
    (hoje.slice(5) < nascimento.slice(5) ? 1 : 0)
  );
}

export const validaCpf = (c: AbstractControl): ValidationErrors | null =>
  !c.value || cpfValido(soDigitos(c.value)) ? null : { cpf: true };
export const validaCnpj = (c: AbstractControl): ValidationErrors | null =>
  !c.value || cnpjValido(limparCnpj(c.value)) ? null : { cnpj: true };
export const validaTelefone = (c: AbstractControl): ValidationErrors | null =>
  !c.value || [10, 11].includes(soDigitos(c.value).length) ? null : { telefone: true };
export const validaCep = (c: AbstractControl): ValidationErrors | null =>
  !c.value || soDigitos(c.value).length === 8 ? null : { cep: true };
export const validaPassado = (c: AbstractControl): ValidationErrors | null =>
  !c.value || (dataValida(c.value) && c.value <= hojeIso()) ? null : { passado: true };
export const validaData = (c: AbstractControl): ValidationErrors | null =>
  !c.value || dataValida(c.value) ? null : { data: true };

@Directive({
  selector: 'input[ccaMascara]',
  host: {
    '(input)': 'formatar()',
    '[attr.inputmode]': "ccaMascara() && ccaMascara() !== 'cnpj' ? 'numeric' : teclado()",
  },
})
export class CampoMascara {
  readonly ccaMascara = input<Mascara>();
  /** `inputmode` quando não há máscara. */
  readonly teclado = input<string | null>(null);
  private readonly el = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  private readonly controle = inject(NgControl);

  protected formatar(): void {
    // Editando no meio do texto, não mexe: o cursor pularia para o fim.
    const mascara = this.ccaMascara();
    if (!mascara || this.el.selectionStart !== this.el.value.length) return;
    this.controle.control?.setValue(mascarar(mascara, this.el.value));
  }
}

@Pipe({ name: 'mascara' })
export class MascaraPipe implements PipeTransform {
  transform = (v: string | null | undefined, tipo: Mascara): string => mascarar(tipo, v) || '–';
}

@Pipe({ name: 'dataLocal', pure: false })
export class DataLocalPipe implements PipeTransform {
  private readonly preferencias = inject(PreferenciasService).atual;
  /** Data simples (AAAA-MM-DD) ou instante ISO; neste caso, mostra também a hora. */
  transform(v: string | null | undefined): string {
    if (!v) return '–';
    const idioma = this.preferencias().idioma;
    return v.length === 10
      ? new Date(`${v}T00:00:00Z`).toLocaleDateString(idioma, { timeZone: 'UTC' })
      : new Date(v).toLocaleString(idioma, { dateStyle: 'short', timeStyle: 'short' });
  }
}
