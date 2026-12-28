import { Component, ElementRef, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { TranslocoDirective } from '@jsverse/transloco';
import { Campo } from '../../shared/campo';
import { conferir, TEXTO } from '../../shared/formularios';

/** Devolve o texto da justificativa. */
@Component({
  imports: [Campo, MatButtonModule, MatDialogModule, ReactiveFormsModule, TranslocoDirective],
  template: `
    <form *transloco="let t" [formGroup]="form" (ngSubmit)="salvar()" novalidate>
      <h2 mat-dialog-title>{{ t('frequencia.justificar_titulo', { nome }) }}</h2>
      <mat-dialog-content class="pilha">
        <p>{{ t('frequencia.justificar_ajuda') }}</p>
        <cca-campo
          rotulo="frequencia.justificativa"
          [maximo]="200"
          [controle]="form.controls.texto"
        />
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-stroked-button type="button" mat-dialog-close>{{ t('acoes.cancelar') }}</button>
        <button mat-flat-button>{{ t('frequencia.justificar') }}</button>
      </mat-dialog-actions>
    </form>
  `,
})
export class JanelaJustificar {
  protected readonly nome = inject<string>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<JanelaJustificar, string>>(MatDialogRef);
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly form = inject(FormBuilder).nonNullable.group({ texto: ['', TEXTO] });

  protected salvar(): void {
    if (conferir(this.form, this.raiz)) this.ref.close(this.form.getRawValue().texto);
  }
}
