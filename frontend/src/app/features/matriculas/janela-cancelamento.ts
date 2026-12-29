import { Component, ElementRef, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { TranslocoDirective } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { Campo } from '../../shared/campo';
import { conferir, TEXTO } from '../../shared/formularios';
import { MatriculasService } from './matriculas.service';
import { ContratoAberto, MAX_MOTIVO } from './modelos';

@Component({
  imports: [Campo, MatButtonModule, MatDialogModule, ReactiveFormsModule, TranslocoDirective],
  template: `
    <form *transloco="let t" [formGroup]="form" (ngSubmit)="salvar()" novalidate>
      <h2 mat-dialog-title>{{ t('matriculas.cancelar_titulo', { numero: c.numero }) }}</h2>
      <mat-dialog-content class="pilha">
        <p>{{ t('matriculas.cancelar_texto') }}</p>
        <cca-campo
          rotulo="matriculas.motivo"
          [linhas]="3"
          [maximo]="maximo"
          [controle]="form.controls.motivo"
        />
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-stroked-button type="button" mat-dialog-close>
          {{ t('matriculas.manter') }}
        </button>
        <button mat-flat-button [disabled]="ocupado()">{{ t('matriculas.cancelar') }}</button>
      </mat-dialog-actions>
    </form>
  `,
})
export class JanelaCancelamento {
  protected readonly c = inject<ContratoAberto>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<JanelaCancelamento, ContratoAberto>>(MatDialogRef);
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly servico = inject(MatriculasService);
  private readonly avisos = inject(AvisosService);
  protected readonly maximo = MAX_MOTIVO;
  protected readonly ocupado = signal(false);
  protected readonly form = inject(FormBuilder).nonNullable.group({ motivo: ['', TEXTO] });

  protected async salvar(): Promise<void> {
    if (this.ocupado() || !conferir(this.form, this.raiz)) return;
    this.ocupado.set(true);
    try {
      this.ref.close(await this.servico.cancelar(this.c.id!, this.form.getRawValue().motivo));
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupado.set(false);
    }
  }
}
