import { Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { TranslocoDirective } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { Anexos } from '../../shared/anexos';
import { Campo } from '../../shared/campo';
import { hojeIso, validaPassado } from '../../shared/formatos';
import { conferir } from '../../shared/formularios';
import { MatriculasService } from './matriculas.service';
import { ContratoAberto, EXTENSOES_CONTRATO } from './modelos';

/** Data em que assinaram no papel e a cópia. A cópia pode vir depois. */
@Component({
  imports: [
    Anexos,
    Campo,
    MatButtonModule,
    MatDialogModule,
    ReactiveFormsModule,
    TranslocoDirective,
  ],
  template: `
    <form *transloco="let t" [formGroup]="form" (ngSubmit)="salvar()" novalidate>
      <h2 mat-dialog-title>{{ t('matriculas.assinatura', { numero: c.numero }) }}</h2>
      <mat-dialog-content class="pilha">
        <cca-campo rotulo="matriculas.assinado_em" tipo="date" [controle]="form.controls.data" />
        <div>
          <h3>{{ t('matriculas.copia') }}</h3>
          <p class="suave">{{ t('matriculas.copia_cuidado') }}</p>
        </div>
        <cca-anexos
          [editavel]="true"
          [(anexos)]="anexos"
          [extensoes]="extensoes"
          ajuda="matriculas.copia_ajuda"
        />
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-stroked-button type="button" mat-dialog-close>{{ t('acoes.cancelar') }}</button>
        <button mat-flat-button [disabled]="ocupado() || enviando()">
          {{ t('matriculas.salvar_assinatura') }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    h3 {
      margin: 0;
      font-size: 1rem;
    }
    p {
      margin: 4px 0 0;
    }
  `,
})
export class JanelaAssinatura {
  protected readonly c = inject<ContratoAberto>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<JanelaAssinatura, ContratoAberto>>(MatDialogRef);
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly servico = inject(MatriculasService);
  private readonly avisos = inject(AvisosService);
  private readonly envio = viewChild(Anexos);
  protected readonly enviando = () => this.envio()?.ocupado() ?? false;
  protected readonly extensoes = EXTENSOES_CONTRATO;
  protected readonly ocupado = signal(false);
  protected readonly anexos = signal(this.c.anexos);
  protected readonly form = inject(FormBuilder).nonNullable.group({
    data: [
      this.c.assinadoEm ?? hojeIso(),
      [
        Validators.required,
        validaPassado,
        (x: AbstractControl<string>) =>
          x.value && x.value < this.c.data ? { antes_do_contrato: true } : null,
      ],
    ],
  });

  protected async salvar(): Promise<void> {
    if (this.ocupado() || this.enviando() || !conferir(this.form, this.raiz)) return;
    this.ocupado.set(true);
    try {
      const { data } = this.form.getRawValue();
      const anexoIds = this.anexos().map((a) => a.id);
      this.ref.close(await this.servico.assinar(this.c.id!, { data, anexoIds }));
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupado.set(false);
    }
  }
}
