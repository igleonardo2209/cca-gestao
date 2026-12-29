import { Component, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { TranslocoDirective } from '@jsverse/transloco';
import { map, startWith } from 'rxjs';
import { Campo } from '../../shared/campo';
import { lerReais, reais, validaReais } from '../../shared/dinheiro';
import { comDesconto, Condicoes, LIMITES_CONDICOES, total } from './modelos';

const INTEIROS = Object.keys(LIMITES_CONDICOES) as (keyof typeof LIMITES_CONDICOES)[];
const inteiro =
  ([min, max]: readonly [number, number]) =>
  (c: AbstractControl<number | null>): ValidationErrors | null =>
    c.value !== null && Number.isInteger(c.value) && c.value >= min && c.value <= max
      ? null
      : { faixa: true };
/** O desconto maior que a parcela daria um valor negativo no contrato. */
const descontoCabe = (c: AbstractControl<string>): ValidationErrors | null => {
  const [parcela, desconto] = [lerReais(c.parent?.get('parcela')?.value ?? ''), lerReais(c.value)];
  return parcela !== null && desconto !== null && desconto >= parcela ? { desconto: true } : null;
};

export const grupoCondicoes = (fb: FormBuilder) => {
  const n = (k: (typeof INTEIROS)[number]) =>
    fb.nonNullable.control(0, [Validators.required, inteiro(LIMITES_CONDICOES[k])]);
  const g = fb.nonNullable.group({
    cargaHoraria: n('cargaHoraria'),
    meses: n('meses'),
    horasSemana: n('horasSemana'),
    materialIncluso: false,
    parcelas: n('parcelas'),
    parcela: ['', [Validators.required, validaReais(1)]],
    desconto: ['', [Validators.required, validaReais(), descontoCabe]],
    primeiroDia: n('primeiroDia'),
    dia: n('dia'),
    material: ['', [Validators.required, validaReais()]],
  });
  g.controls.parcela.valueChanges.subscribe(() => g.controls.desconto.updateValueAndValidity());
  return g;
};
export type GrupoCondicoes = ReturnType<typeof grupoCondicoes>;

export const paraCampos = (c: Condicoes) => ({
  ...c,
  parcela: reais(c.parcela),
  desconto: reais(c.desconto),
  material: reais(c.material),
});
/** Só com o formulário válido. */
export function lerCondicoes(g: GrupoCondicoes): Condicoes {
  const v = g.getRawValue();
  return {
    ...v,
    parcela: lerReais(v.parcela) ?? 0,
    desconto: lerReais(v.desconto) ?? 0,
    material: lerReais(v.material) ?? 0,
  };
}

/** Curso e valores. O total e o valor com desconto saem da conta: ninguém digita. */
@Component({
  selector: 'cca-campos-condicoes',
  imports: [Campo, ReactiveFormsModule, TranslocoDirective],
  template: `
    @let c = grupo().controls;
    <ng-container *transloco="let t">
      <h3>{{ t('contrato.do_curso') }}</h3>
      <div class="grade">
        <cca-campo rotulo="contrato.cargaHoraria" tipo="number" [controle]="c.cargaHoraria" />
        <cca-campo rotulo="contrato.meses" tipo="number" [controle]="c.meses" />
        <cca-campo rotulo="contrato.horasSemana" tipo="number" [controle]="c.horasSemana" />
      </div>
      <h3>{{ t('contrato.dos_valores') }}</h3>
      <div class="grade">
        <cca-campo rotulo="contrato.parcelas" tipo="number" [controle]="c.parcelas" />
        <cca-campo
          rotulo="contrato.parcela"
          [decimal]="true"
          [maximo]="12"
          [controle]="c.parcela"
        />
        <cca-campo
          rotulo="contrato.desconto"
          [decimal]="true"
          [maximo]="12"
          [controle]="c.desconto"
        />
        <cca-campo rotulo="contrato.primeiroDia" tipo="number" [controle]="c.primeiroDia" />
        <cca-campo rotulo="contrato.dia" tipo="number" [controle]="c.dia" />
        <cca-campo
          rotulo="contrato.material"
          [decimal]="true"
          [maximo]="12"
          [controle]="c.material"
        />
      </div>
      <label class="opcao" [formGroup]="grupo()"
        ><input type="checkbox" formControlName="materialIncluso" /><span>{{
          t('contrato.materialIncluso')
        }}</span></label
      >
      @if (conta.value(); as x) {
        <p class="conta" role="status">
          {{ t('contrato.conta', { total: x.total, valor: x.valor }) }}
        </p>
      }
    </ng-container>
  `,
  styles: `
    :host {
      display: grid;
      gap: 12px;
    }
    h3 {
      margin: 0;
      font-size: 1rem;
    }
    .conta {
      margin: 0;
      padding: 12px 16px;
      border-radius: 8px;
      background: var(--realce);
      font-weight: 600;
    }
  `,
})
export class CamposCondicoes {
  readonly grupo = input.required<GrupoCondicoes>();
  protected readonly conta = rxResource({
    params: () => this.grupo(),
    stream: ({ params: g }) =>
      g.valueChanges.pipe(
        startWith(null),
        map(() => {
          if (g.invalid) return null;
          const c = lerCondicoes(g);
          return { total: reais(total(c)), valor: reais(comDesconto(c)) };
        }),
      ),
  });
}
