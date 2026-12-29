import { Component, inject, input, Pipe, PipeTransform } from '@angular/core';
import {
  AbstractControl,
  FormArray,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { mdiDeleteOutline } from '@mdi/js';
import { Campo } from './campo';
import { Icone } from './icone';
import { DIAS, Horario } from './modelos-pessoa';

export function terminaDepois(g: AbstractControl): ValidationErrors | null {
  const [inicio, fim] = [g.get('inicio')!.value, g.get('fim')!];
  if (inicio && fim.value && fim.value <= inicio) fim.setErrors({ ordem: true });
  else if (fim.hasError('ordem')) fim.updateValueAndValidity({ onlySelf: true });
  return null;
}
export const grupoHorario = (fb: FormBuilder, h: Horario = { dia: 1, inicio: '', fim: '' }) =>
  fb.nonNullable.group(
    {
      dia: [h.dia],
      inicio: [h.inicio, Validators.required],
      fim: [h.fim, Validators.required],
    },
    { validators: terminaDepois },
  );

/** Linhas de dia, início e fim. Cada linha nova repete o horário da anterior, no dia seguinte. */
@Component({
  selector: 'cca-lista-horarios',
  imports: [
    Campo,
    Icone,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    ReactiveFormsModule,
    TranslocoDirective,
  ],
  template: `
    <div class="pilha" *transloco="let t">
      @for (l of lista().controls; track l; let i = $index) {
        <div
          class="horario"
          role="group"
          [formGroup]="l"
          [attr.aria-label]="t('equipe.horario', { numero: i + 1 })"
        >
          <mat-form-field appearance="outline">
            <mat-label>{{ t('equipe.dia') }}</mat-label>
            <select matNativeControl [id]="'dia-' + i" formControlName="dia">
              @for (dia of dias; track dia) {
                <option [ngValue]="dia">{{ t('dias.' + dia) }}</option>
              }
            </select>
          </mat-form-field>
          <cca-campo rotulo="equipe.inicio" tipo="time" [controle]="l.controls.inicio" />
          <cca-campo rotulo="equipe.fim" tipo="time" [controle]="l.controls.fim" />
          <button
            mat-icon-button
            type="button"
            (click)="remover(i)"
            [attr.aria-label]="t('equipe.remover_horario', { numero: i + 1 })"
          >
            <cca-icone [desenho]="iconeRemover" />
          </button>
        </div>
      }
      <div>
        <button mat-stroked-button type="button" id="incluir-horario" (click)="incluir()">
          {{ t('equipe.incluir_horario') }}
        </button>
      </div>
    </div>
  `,
  styles: `
    .horario {
      display: grid;
      grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr) minmax(0, 1fr) 48px;
      gap: 8px 12px;
      max-width: 640px;
    }
    .horario button {
      margin-top: 4px;
    }
    @media (max-width: 767px) {
      .horario {
        grid-template-columns: 1fr 1fr 48px;
      }
      .horario mat-form-field {
        grid-column: 1 / -1;
      }
    }
  `,
})
export class ListaHorarios {
  private readonly fb = inject(FormBuilder);
  readonly lista = input.required<FormArray<ReturnType<typeof grupoHorario>>>();
  protected readonly dias = DIAS;
  protected readonly iconeRemover = mdiDeleteOutline;

  protected incluir(): void {
    const lista = this.lista();
    const h = lista.controls.at(-1)?.getRawValue();
    lista.push(grupoHorario(this.fb, h && { ...h, dia: (h.dia % 6) + 1 }));
    lista.markAsDirty();
    this.focar(`dia-${lista.length - 1}`);
  }
  protected remover(i: number): void {
    this.lista().removeAt(i);
    this.lista().markAsDirty();
    this.focar('incluir-horario');
  }
  private focar(id: string): void {
    setTimeout(() => document.getElementById(id)?.focus());
  }
}

/** "Seg e qua, 14:00–15:30". Dias com o mesmo horário ficam juntos. */
@Pipe({ name: 'horarios', pure: false })
export class HorariosPipe implements PipeTransform {
  private readonly t = inject(TranslocoService);

  transform(horarios: Horario[]): string {
    return textoHorarios(horarios, this.t);
  }
}
export function textoHorarios(horarios: Horario[], t: TranslocoService): string {
  if (!horarios.length) return t.translate('turmas.horario_a_definir');
  const grupos = new Map<string, number[]>();
  for (const h of [...horarios].sort((a, b) => a.dia - b.dia)) {
    const chave = `${h.inicio}–${h.fim}`;
    grupos.set(chave, [...(grupos.get(chave) ?? []), h.dia]);
  }
  return [...grupos]
    .map(([horas, dias]) => {
      const nomes = dias.map((d) => t.translate<string>(`dias_curtos.${d}`));
      const lista = new Intl.ListFormat(t.getActiveLang(), { type: 'conjunction' }).format(nomes);
      return `${lista}, ${horas}`;
    })
    .join('; ');
}
