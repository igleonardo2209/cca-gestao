import { Component, ElementRef, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslocoDirective } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { Campo } from '../../shared/campo';
import { hojeIso, validaData } from '../../shared/formatos';
import { conferir } from '../../shared/formularios';
import { MatriculasService } from './matriculas.service';
import { PainelMatriculas, PeriodoRematricula } from './modelos';

/** A direção abre, prorroga ou encerra a rematrícula de um ano. */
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
      <h2 mat-dialog-title>{{ t('matriculas.periodo') }}</h2>
      <mat-dialog-content class="pilha">
        <p>{{ t('matriculas.periodo_ajuda') }}</p>
        <mat-form-field appearance="outline">
          <mat-label>{{ t('matriculas.ano') }}</mat-label>
          <select matNativeControl formControlName="ano">
            @for (a of anos; track a) {
              <option [ngValue]="a">{{ a }}</option>
            }
          </select>
        </mat-form-field>
        <cca-campo rotulo="matriculas.inicio" tipo="date" [controle]="form.controls.inicio" />
        <cca-campo rotulo="matriculas.fim" tipo="date" [controle]="form.controls.fim" />
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-stroked-button type="button" mat-dialog-close>{{ t('acoes.cancelar') }}</button>
        <button mat-flat-button [disabled]="ocupado()">{{ t('matriculas.salvar_periodo') }}</button>
      </mat-dialog-actions>
    </form>
  `,
})
export class JanelaPeriodo {
  private readonly atual = inject<PeriodoRematricula | null>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<JanelaPeriodo, PainelMatriculas>>(MatDialogRef);
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly servico = inject(MatriculasService);
  private readonly avisos = inject(AvisosService);
  protected readonly ocupado = signal(false);
  protected readonly anos = [0, 1].map((n) => Number(hojeIso().slice(0, 4)) + n);
  protected readonly form = inject(FormBuilder).nonNullable.group({
    ano: this.anos.includes(this.atual?.ano ?? 0) ? this.atual!.ano : this.anos[1],
    inicio: [this.atual?.inicio ?? hojeIso(), [Validators.required, validaData]],
    fim: [
      this.atual?.fim ?? '',
      [
        Validators.required,
        validaData,
        (c: AbstractControl<string>) => {
          const inicio = c.parent?.get('inicio')?.value as string | undefined;
          return c.value && inicio && c.value < inicio ? { ordem: true } : null;
        },
      ],
    ],
  });

  protected async salvar(): Promise<void> {
    this.form.controls.fim.updateValueAndValidity();
    if (this.ocupado() || !conferir(this.form, this.raiz)) return;
    this.ocupado.set(true);
    try {
      this.ref.close(await this.servico.gravarPeriodo(this.form.getRawValue()));
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupado.set(false);
    }
  }
}
