import { Component, ElementRef, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslocoDirective } from '@jsverse/transloco';
import { conferir } from '../../shared/formularios';
import { Destino, Fechamento } from './modelos';

export interface DadosDestino {
  livro: string;
  destinos: NonNullable<Fechamento['destinos']>;
  aprovados: number;
  reprovados: number;
}

/** No último livro infantil, a direção diz se a turma continua em outro ou se o curso acabou. */
@Component({
  imports: [
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    ReactiveFormsModule,
    TranslocoDirective,
  ],
  template: `
    <form *transloco="let t" [formGroup]="form" (ngSubmit)="confirmar()" novalidate>
      <h2 mat-dialog-title id="titulo-destino">{{ t('fechamento.destino_titulo') }}</h2>
      <mat-dialog-content class="pilha">
        <p>{{ t('fechamento.destino_texto', d) }}</p>
        <div class="escolhas" role="radiogroup" aria-labelledby="titulo-destino">
          @for (x of opcoes; track x) {
            <label class="escolha">
              <input type="radio" [value]="x" formControlName="escolha" />
              <span
                ><strong>{{ t('fechamento.destino_' + x) }}</strong>
                <span class="suave">{{ t('fechamento.destino_' + x + '_ajuda') }}</span></span
              >
            </label>
          }
        </div>
        @if (form.controls.escolha.touched && form.controls.escolha.invalid) {
          <p class="erro" role="alert">{{ t('fechamento.destino_escolha') }}</p>
        }
        @if (form.controls.escolha.value === 'continuar') {
          <mat-form-field appearance="outline">
            <mat-label>{{ t('livros.proximo') }}</mat-label>
            <select matNativeControl formControlName="livroId">
              <option [ngValue]="null"></option>
              @for (l of d.destinos; track l.id) {
                <option [ngValue]="l.id">{{ l.nome }}</option>
              }
            </select>
            <mat-error>{{ t('campos.required') }}</mat-error>
          </mat-form-field>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-stroked-button type="button" mat-dialog-close>{{ t('acoes.cancelar') }}</button>
        <button mat-flat-button>{{ t('fechamento.acao_CONFIRMAR') }}</button>
      </mat-dialog-actions>
    </form>
  `,
})
export class JanelaDestino {
  protected readonly d = inject<DadosDestino>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<JanelaDestino, Destino>>(MatDialogRef);
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly opcoes = this.d.destinos.length ? ['continuar', 'encerrar'] : ['encerrar'];
  protected readonly form = inject(FormBuilder).group(
    {
      escolha: [null as string | null, Validators.required],
      livroId: [null as number | null],
    },
    {
      validators: (g) => {
        const falta = g.get('escolha')!.value === 'continuar' && !g.get('livroId')!.value;
        g.get('livroId')!.setErrors(falta ? { required: true } : null);
        return null;
      },
    },
  );

  protected confirmar(): void {
    if (!conferir(this.form, this.raiz)) return;
    const { escolha, livroId } = this.form.getRawValue();
    this.ref.close(escolha === 'continuar' ? { livroId: livroId! } : { encerrar: true });
  }
}
