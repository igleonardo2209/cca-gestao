import { Component, ElementRef, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { TranslocoDirective } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { Campo } from '../../shared/campo';
import { hojeIso, validaData } from '../../shared/formatos';
import { conferir, TEXTO } from '../../shared/formularios';
import { AvisoTv, ControleTv, MAX_AVISO } from './modelos';
import { TvService } from './tv.service';

/** Aviso curto, escrito só para a TV. Qualquer visitante lê. */
@Component({
  imports: [Campo, MatButtonModule, MatDialogModule, ReactiveFormsModule, TranslocoDirective],
  template: `
    <form *transloco="let t" [formGroup]="form" (ngSubmit)="salvar()" novalidate>
      <h2 mat-dialog-title>{{ t(aviso ? 'tv.editar_aviso' : 'tv.novo_aviso') }}</h2>
      <mat-dialog-content class="pilha">
        <p>{{ t('tv.aviso_ajuda') }}</p>
        <cca-campo
          rotulo="tv.texto"
          [linhas]="3"
          [maximo]="maximo"
          [controle]="form.controls.texto"
        />
        <cca-campo rotulo="tv.inicio" tipo="date" [controle]="form.controls.inicio" />
        <cca-campo
          rotulo="tv.fim"
          ajuda="tv.fim_ajuda"
          tipo="date"
          [controle]="form.controls.fim"
        />
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-stroked-button type="button" mat-dialog-close>{{ t('acoes.cancelar') }}</button>
        <button mat-flat-button [disabled]="ocupado()">{{ t('tv.salvar_aviso') }}</button>
      </mat-dialog-actions>
    </form>
  `,
})
export class JanelaAviso {
  protected readonly aviso = inject<AvisoTv | null>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<JanelaAviso, ControleTv>>(MatDialogRef);
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly servico = inject(TvService);
  private readonly avisos = inject(AvisosService);
  protected readonly maximo = MAX_AVISO;
  protected readonly ocupado = signal(false);
  protected readonly form = inject(FormBuilder).nonNullable.group({
    texto: [this.aviso?.texto ?? '', TEXTO],
    inicio: [this.aviso?.inicio ?? hojeIso(), [Validators.required, validaData]],
    fim: [
      this.aviso?.fim ?? '',
      [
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
      this.ref.close(
        await this.servico.gravarAviso(this.aviso?.id ?? null, this.form.getRawValue()),
      );
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupado.set(false);
    }
  }
}
