import { Component, ElementRef, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { TranslocoDirective } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { Campo } from '../../shared/campo';
import { conferir, inteiroEntre, TEXTO } from '../../shared/formularios';
import { CriterioChampions } from '../tv/modelos';
import { TvService } from '../tv/tv.service';

/** Uma forma de ganhar pontos no CCA Champions. */
@Component({
  imports: [Campo, MatButtonModule, MatDialogModule, ReactiveFormsModule, TranslocoDirective],
  template: `
    <form *transloco="let t" [formGroup]="form" (ngSubmit)="salvar()" novalidate>
      <h2 mat-dialog-title>
        {{ t(criterio ? 'champions.editar_criterio' : 'champions.novo_criterio') }}
      </h2>
      <mat-dialog-content class="pilha">
        <p>{{ t('champions.criterio_ajuda') }}</p>
        <cca-campo rotulo="champions.criterio" [maximo]="60" [controle]="form.controls.nome" />
        <cca-campo rotulo="champions.valor" tipo="number" [controle]="form.controls.pontos" />
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-stroked-button type="button" mat-dialog-close>{{ t('acoes.cancelar') }}</button>
        <button mat-flat-button [disabled]="ocupado()">{{ t('champions.salvar_criterio') }}</button>
      </mat-dialog-actions>
    </form>
  `,
})
export class JanelaCriterio {
  protected readonly criterio = inject<CriterioChampions | null>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<JanelaCriterio, CriterioChampions[]>>(MatDialogRef);
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly servico = inject(TvService);
  private readonly avisos = inject(AvisosService);
  protected readonly ocupado = signal(false);
  protected readonly form = inject(FormBuilder).group({
    nome: [this.criterio?.nome ?? '', TEXTO],
    pontos: [this.criterio?.pontos ?? null, inteiroEntre(1, 1000)],
  });

  protected async salvar(): Promise<void> {
    if (this.ocupado() || !conferir(this.form, this.raiz)) return;
    this.ocupado.set(true);
    const { nome, pontos } = this.form.getRawValue();
    try {
      this.ref.close(
        await this.servico.gravarCriterio(this.criterio?.id ?? null, {
          nome: nome!,
          pontos: Number(pontos),
        }),
      );
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupado.set(false);
    }
  }
}
