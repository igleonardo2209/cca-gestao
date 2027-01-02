import { Component, ElementRef, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { TranslocoDirective } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { Campo } from '../../shared/campo';
import { conferir, TEXTO } from '../../shared/formularios';
import { AlunosService } from './alunos.service';
import { Anotacao, Anotacoes, MAX_ANOTACAO } from './anotacoes-modelos';

export interface DadosAnotacao {
  alunoId: number;
  nome: string;
  /** Sem ela, é uma observação nova. */
  anotacao?: Anotacao;
}

/** Salva sem fechar antes da resposta: uma falha não perde o que foi escrito. */
@Component({
  imports: [Campo, MatButtonModule, MatDialogModule, ReactiveFormsModule, TranslocoDirective],
  template: `
    <form *transloco="let t" [formGroup]="form" (ngSubmit)="salvar()" novalidate>
      <h2 mat-dialog-title>
        {{ t(d.anotacao ? 'anotacoes.editar_titulo' : 'anotacoes.nova_titulo', { nome: d.nome }) }}
      </h2>
      <mat-dialog-content class="pilha">
        <p>{{ t('anotacoes.cuidado') }}</p>
        <cca-campo
          rotulo="anotacoes.texto"
          [linhas]="5"
          [maximo]="maximo"
          [controle]="form.controls.texto"
        />
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-stroked-button type="button" mat-dialog-close>{{ t('acoes.cancelar') }}</button>
        <button mat-flat-button [disabled]="ocupado()">{{ t('anotacoes.salvar') }}</button>
      </mat-dialog-actions>
    </form>
  `,
})
export class JanelaAnotacao {
  protected readonly d = inject<DadosAnotacao>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<JanelaAnotacao, Anotacoes>>(MatDialogRef);
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly servico = inject(AlunosService);
  private readonly avisos = inject(AvisosService);
  protected readonly maximo = MAX_ANOTACAO;
  protected readonly ocupado = signal(false);
  protected readonly form = inject(FormBuilder).nonNullable.group({
    texto: [this.d.anotacao?.texto ?? '', TEXTO],
  });

  protected async salvar(): Promise<void> {
    if (this.ocupado() || !conferir(this.form, this.raiz)) return;
    this.ocupado.set(true);
    try {
      const { texto } = this.form.getRawValue();
      this.ref.close(await this.servico.gravarAnotacao(this.d.alunoId, texto, this.d.anotacao?.id));
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupado.set(false);
    }
  }
}
