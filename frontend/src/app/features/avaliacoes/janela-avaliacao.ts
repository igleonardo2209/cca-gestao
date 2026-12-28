import { Component, ElementRef, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslocoDirective } from '@jsverse/transloco';
import { Campo } from '../../shared/campo';
import { validaData } from '../../shared/formatos';
import { conferir, TEXTO } from '../../shared/formularios';
import { AvaliacaoTurma, DadosAvaliacao, Lancamento } from './modelos';
import { lerNota, validaNota } from './nota';

export interface DadosJanelaAvaliacao {
  criterios: Lancamento['criterios'];
  /** Ausente quando se acrescenta uma avaliação. */
  avaliacao?: AvaliacaoTurma;
}

/** Nome, data, pontos e peso de uma avaliação. */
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
      <h2 mat-dialog-title>{{ t(d.avaliacao ? 'notas.editar_titulo' : 'notas.nova_titulo') }}</h2>
      <mat-dialog-content class="pilha">
        @if (!d.avaliacao) {
          <p>{{ t('notas.nova_ajuda') }}</p>
        }
        <mat-form-field appearance="outline">
          <mat-label>{{ t('livros.criterio') }}</mat-label>
          <select matNativeControl formControlName="criterio">
            <option value=""></option>
            @for (c of d.criterios; track c.nome) {
              <option [value]="c.nome">{{ c.nome }} ({{ c.pontos }})</option>
            }
          </select>
          <mat-error>{{ t('campos.required') }}</mat-error>
        </mat-form-field>
        <cca-campo rotulo="notas.nome" [maximo]="80" [controle]="form.controls.nome" />
        <cca-campo rotulo="notas.data" tipo="date" [controle]="form.controls.data" />
        <div class="grade">
          <cca-campo
            rotulo="notas.maximo"
            [decimal]="true"
            ajuda="notas.maximo_ajuda"
            [controle]="form.controls.maximo"
          />
          <cca-campo
            rotulo="notas.peso"
            [decimal]="true"
            ajuda="notas.peso_ajuda"
            [controle]="form.controls.peso"
          />
        </div>
        <cca-campo
          rotulo="notas.detalhes"
          [linhas]="2"
          [maximo]="500"
          [controle]="form.controls.descricao"
        />
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-stroked-button type="button" mat-dialog-close>{{ t('acoes.cancelar') }}</button>
        <button mat-flat-button>{{ t('notas.salvar_avaliacao') }}</button>
      </mat-dialog-actions>
    </form>
  `,
})
export class JanelaAvaliacao {
  protected readonly d = inject<DadosJanelaAvaliacao>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<JanelaAvaliacao, DadosAvaliacao>>(MatDialogRef);
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly a = this.d.avaliacao;
  protected readonly form = inject(FormBuilder).nonNullable.group({
    // Com notas ou como padrão do critério, a avaliação não muda de critério.
    criterio: [
      { value: this.a?.criterio ?? '', disabled: !!this.a && (!this.a.id || this.a.comNotas) },
      TEXTO,
    ],
    nome: [this.a?.nome ?? '', TEXTO],
    data: [this.a?.data ?? '', validaData],
    maximo: [String(this.a?.maximo ?? ''), [...TEXTO, validaNota(1000, 0.01)]],
    peso: [String(this.a?.peso ?? 1), [...TEXTO, validaNota(100, 0.01)]],
    descricao: [this.a?.descricao ?? ''],
  });

  protected salvar(): void {
    if (!conferir(this.form, this.raiz)) return;
    const v = this.form.getRawValue();
    this.ref.close({
      ...v,
      data: v.data || null,
      maximo: lerNota(v.maximo)!,
      peso: lerNota(v.peso)!,
    });
  }
}
