import { Component, ElementRef, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslocoDirective } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { Campo } from '../../shared/campo';
import { hojeIso, validaData } from '../../shared/formatos';
import { conferir } from '../../shared/formularios';
import { EquipeService } from './equipe.service';
import { Colaborador, TipoAusencia, TIPOS_AUSENCIA } from './modelos';

/** Atraso é de um dia só e tem minutos; os outros tipos têm período. */
function periodo(g: AbstractControl): ValidationErrors | null {
  const atraso = g.get('tipo')!.value === 'ATRASO';
  const fim = g.get('fim')!;
  const minutos = g.get('minutos')!;
  fim.setErrors(
    atraso
      ? null
      : (Validators.required(fim) ??
          validaData(fim) ??
          (fim.value < g.get('inicio')!.value ? { ordem: true } : null)),
  );
  const m = minutos.value as number | null;
  minutos.setErrors(!atraso || (m !== null && m >= 1 && m <= 600) ? null : { minutos: true });
  return null;
}

@Component({
  imports: [
    Campo,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    ReactiveFormsModule,
    TranslocoDirective,
  ],
  template: `
    <form *transloco="let t" [formGroup]="form" (ngSubmit)="salvar()" novalidate>
      <h2 mat-dialog-title>{{ t('ausencias.janela', { nome: professor.nome }) }}</h2>
      <mat-dialog-content class="pilha">
        <mat-form-field appearance="outline">
          <mat-label>{{ t('ausencias.tipo') }}</mat-label>
          <select matNativeControl formControlName="tipo">
            @for (x of tipos; track x) {
              <option [value]="x">{{ t('ausencias.' + x) }}</option>
            }
          </select>
        </mat-form-field>
        <div class="grade">
          @if (form.controls.tipo.value === 'ATRASO') {
            <cca-campo rotulo="ausencias.dia" tipo="date" [controle]="form.controls.inicio" />
            <cca-campo
              rotulo="ausencias.minutos"
              tipo="number"
              [controle]="form.controls.minutos"
            />
          } @else {
            <cca-campo rotulo="ausencias.de" tipo="date" [controle]="form.controls.inicio" />
            <cca-campo rotulo="ausencias.ate" tipo="date" [controle]="form.controls.fim" />
          }
        </div>
        <cca-campo rotulo="ausencias.motivo" [maximo]="200" [controle]="form.controls.motivo" />
        <label class="opcao"
          ><input type="checkbox" formControlName="justificada" />{{
            t('ausencias.justificada')
          }}</label
        >
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-stroked-button type="button" mat-dialog-close>{{ t('acoes.cancelar') }}</button>
        <button mat-flat-button [disabled]="salvando()">{{ t('ausencias.registrar') }}</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .pilha {
      padding-top: 8px !important;
      gap: 12px;
    }
  `,
})
export class JanelaAusencia {
  protected readonly professor = inject<Colaborador>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<JanelaAusencia, Colaborador>>(MatDialogRef);
  private readonly servico = inject(EquipeService);
  private readonly avisos = inject(AvisosService);
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly tipos = TIPOS_AUSENCIA;
  protected readonly salvando = signal(false);
  protected readonly form = this.fb.group(
    {
      tipo: this.fb.control<TipoAusencia>('FALTA'),
      inicio: [hojeIso(), [Validators.required, validaData]],
      fim: [hojeIso()],
      minutos: this.fb.control<number | null>(null),
      motivo: [''],
      justificada: [false],
    },
    { validators: periodo },
  );

  protected async salvar(): Promise<void> {
    if (this.salvando() || !conferir(this.form, this.raiz)) return;
    const v = this.form.getRawValue();
    this.salvando.set(true);
    try {
      this.ref.close(
        await this.servico.registrarAusencia(this.professor.id, {
          ...v,
          minutos: v.minutos === null ? null : Number(v.minutos),
          fim: v.tipo === 'ATRASO' ? v.inicio : v.fim,
        }),
      );
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.salvando.set(false);
    }
  }
}
