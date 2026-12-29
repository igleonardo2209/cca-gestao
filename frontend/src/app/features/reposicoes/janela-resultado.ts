import { Component, ElementRef, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { TranslocoDirective } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { Campo } from '../../shared/campo';
import { conferir } from '../../shared/formularios';
import { MAX_FEITO, PainelReposicoes, Reposicao } from './modelos';

export interface DadosJanelaResultado {
  reposicao: Reposicao;
  gravar: (e: { veio: boolean; feito: string }) => Promise<PainelReposicoes>;
}

/** Diz se o aluno veio e, se veio, o que foi feito. */
@Component({
  imports: [Campo, MatButtonModule, MatDialogModule, ReactiveFormsModule, TranslocoDirective],
  template: `
    <form *transloco="let t" [formGroup]="form" (ngSubmit)="salvar()" novalidate>
      @let titulo = t('reposicoes.resultado_titulo', { nome: r.aluno });
      <h2 mat-dialog-title id="titulo-resultado">{{ titulo }}</h2>
      <mat-dialog-content class="pilha">
        <div class="escolhas" role="radiogroup" aria-labelledby="titulo-resultado">
          @for (x of opcoes; track x.id) {
            <label class="escolha">
              <input type="radio" [value]="x.veio" formControlName="veio" />
              <span
                ><strong>{{ t('reposicoes.' + x.id) }}</strong>
                <span class="suave">{{ t('reposicoes.' + x.id + '_ajuda') }}</span></span
              >
            </label>
          }
        </div>
        @if (form.controls.veio.touched && form.controls.veio.invalid) {
          <p class="erro" role="alert">{{ t('reposicoes.escolha') }}</p>
        }
        @if (form.controls.veio.value) {
          <cca-campo
            rotulo="reposicoes.feito_campo"
            [linhas]="3"
            [maximo]="maximo"
            [controle]="form.controls.feito"
          />
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-stroked-button type="button" mat-dialog-close>{{ t('acoes.cancelar') }}</button>
        <button mat-flat-button [disabled]="ocupado()">
          {{ t('reposicoes.salvar_resultado') }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .escolhas {
      display: grid;
      gap: 10px;
    }
    .escolha {
      display: flex;
      gap: 12px;
      align-items: center;
      min-height: 44px;
      padding: 10px 14px;
      border: 1px solid var(--contorno);
      border-radius: 8px;
      cursor: pointer;
    }
    .escolha:has(:checked) {
      border-color: var(--primaria);
      box-shadow: inset 0 0 0 1px var(--primaria);
    }
    .escolha input {
      flex: none;
      width: 1.25rem;
      height: 1.25rem;
      margin: 0;
      accent-color: var(--primaria);
    }
    .escolha .suave {
      display: block;
    }
  `,
})
export class JanelaResultado {
  private readonly d = inject<DadosJanelaResultado>(MAT_DIALOG_DATA);
  protected readonly r = this.d.reposicao;
  private readonly ref = inject<MatDialogRef<JanelaResultado, PainelReposicoes>>(MatDialogRef);
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly avisos = inject(AvisosService);
  protected readonly maximo = MAX_FEITO;
  protected readonly opcoes = [
    { id: 'veio', veio: true },
    { id: 'nao_veio', veio: false },
  ];
  protected readonly ocupado = signal(false);
  protected readonly form = inject(FormBuilder).group({
    veio: [this.r.situacao === 'MARCADA' ? null : this.r.situacao === 'FEITA', Validators.required],
    feito: [this.r.feito],
  });

  protected async salvar(): Promise<void> {
    if (this.ocupado() || !conferir(this.form, this.raiz)) return;
    this.ocupado.set(true);
    try {
      const { veio, feito } = this.form.getRawValue();
      this.ref.close(await this.d.gravar({ veio: !!veio, feito: feito ?? '' }));
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupado.set(false);
    }
  }
}
