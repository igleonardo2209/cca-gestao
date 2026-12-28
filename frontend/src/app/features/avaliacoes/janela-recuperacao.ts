import { Component, ElementRef, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslocoDirective } from '@jsverse/transloco';
import { Campo } from '../../shared/campo';
import { hojeIso, validaPassado } from '../../shared/formatos';
import { conferir, TEXTO } from '../../shared/formularios';
import { AlunoLancamento, RecuperacaoEnviada } from './modelos';
import { lerNota, NotaPipe, validaNota } from './nota';

/** Uma nova tentativa numa avaliação não atingida. */
@Component({
  imports: [
    Campo,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    NotaPipe,
    ReactiveFormsModule,
    TranslocoDirective,
  ],
  template: `
    <form *transloco="let t" [formGroup]="form" (ngSubmit)="salvar()" novalidate>
      <h2 mat-dialog-title>{{ t('notas.recuperacao_de', { nome: aluno.nome }) }}</h2>
      <mat-dialog-content class="pilha">
        <p>{{ t('notas.recuperacao_ajuda') }}</p>
        <mat-form-field appearance="outline">
          <mat-label>{{ t('notas.avaliacao') }}</mat-label>
          <select matNativeControl formControlName="avaliacaoId" (change)="trocar()">
            @for (r of aluno.recuperaveis; track r.avaliacaoId) {
              <option [ngValue]="r.avaliacaoId">
                {{ r.nome }}: {{ r.melhor | nota }} {{ t('tabela.de') }} {{ r.maximo | nota }}
              </option>
            }
          </select>
        </mat-form-field>
        <cca-campo
          rotulo="notas.nota_recuperacao"
          [decimal]="true"
          [controle]="form.controls.valor"
        />
        <cca-campo rotulo="notas.data" tipo="date" [controle]="form.controls.data" />
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-stroked-button type="button" mat-dialog-close>{{ t('acoes.cancelar') }}</button>
        <button mat-flat-button>{{ t('notas.salvar_recuperacao') }}</button>
      </mat-dialog-actions>
    </form>
  `,
})
export class JanelaRecuperacao {
  protected readonly aluno = inject<AlunoLancamento>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<JanelaRecuperacao, RecuperacaoEnviada>>(MatDialogRef);
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly form = inject(FormBuilder).nonNullable.group({
    avaliacaoId: this.aluno.recuperaveis[0].avaliacaoId,
    valor: ['', [...TEXTO, validaNota(this.aluno.recuperaveis[0].maximo)]],
    data: [hojeIso(), [...TEXTO, validaPassado]],
  });

  protected trocar(): void {
    const { avaliacaoId, valor } = this.form.controls;
    const { maximo } = this.aluno.recuperaveis.find((r) => r.avaliacaoId === avaliacaoId.value)!;
    valor.setValidators([...TEXTO, validaNota(maximo)]);
    valor.updateValueAndValidity();
  }
  protected salvar(): void {
    if (!conferir(this.form, this.raiz)) return;
    const v = this.form.getRawValue();
    this.ref.close({ ...v, valor: lerNota(v.valor)!, alunoId: this.aluno.id });
  }
}
