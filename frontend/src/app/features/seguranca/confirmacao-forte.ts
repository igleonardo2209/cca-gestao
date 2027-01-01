import { Component, inject, Injectable, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslocoDirective } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { paraErroApi } from '../../core/erros';
import { Campo } from '../../shared/campo';
import { conferir, TEXTO } from '../../shared/formularios';

export interface Digitado {
  motivo: string;
  senha: string;
  palavra: string;
}
interface Pedido {
  titulo: string;
  texto: string;
  confirmar: string;
  dados?: Record<string, unknown>;
  /** Só para o que não tem volta. */
  palavra?: string;
  comMotivo?: boolean;
  /** Roda com a janela aberta: senha errada aparece aqui, sem perder o que foi digitado. */
  enviar: (d: Digitado) => Promise<void>;
}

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
    <ng-container *transloco="let t">
      <h2 mat-dialog-title>{{ t(p.titulo, p.dados) }}</h2>
      <form [formGroup]="form" (ngSubmit)="enviar()" novalidate>
        <mat-dialog-content>
          <p>{{ t(p.texto, p.dados) }}</p>
          @if (erro()) {
            <p class="erro" role="alert">{{ t('erros.' + erro()) }}</p>
          }
          @if (p.comMotivo) {
            <cca-campo
              rotulo="privacidade.motivo"
              [linhas]="2"
              [maximo]="500"
              [controle]="form.controls.motivo"
            />
          }
          <mat-form-field appearance="outline">
            <mat-label>{{ t('conta.dois_confirme') }}</mat-label>
            <input
              matInput
              type="password"
              autocomplete="current-password"
              formControlName="senha"
            />
            <mat-error>{{ t('conta.informe_atual') }}</mat-error>
          </mat-form-field>
          @if (p.palavra) {
            <mat-form-field appearance="outline">
              <mat-label>{{ t('privacidade.digite', { palavra: p.palavra }) }}</mat-label>
              <input
                matInput
                autocomplete="off"
                autocapitalize="characters"
                formControlName="palavra"
              />
              <mat-error>{{ t('privacidade.digite', { palavra: p.palavra }) }}</mat-error>
            </mat-form-field>
          }
        </mat-dialog-content>
        <mat-dialog-actions align="end">
          <button mat-stroked-button type="button" mat-dialog-close>
            {{ t('acoes.cancelar') }}
          </button>
          <button mat-flat-button type="submit" [disabled]="enviando()">
            {{ t(p.confirmar) }}
          </button>
        </mat-dialog-actions>
      </form>
    </ng-container>
  `,
  styles: `
    mat-form-field {
      width: 100%;
    }
    p {
      margin: 0 0 16px;
    }
    .erro {
      font-weight: 600;
    }
  `,
})
class JanelaForte {
  protected readonly p = inject<Pedido>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef);
  protected readonly erro = signal('');
  protected readonly enviando = signal(false);
  protected readonly form = inject(FormBuilder).nonNullable.group({
    motivo: ['', this.p.comMotivo ? TEXTO : []],
    senha: ['', Validators.required],
    palavra: ['', this.p.palavra ? [Validators.required, Validators.pattern(this.p.palavra)] : []],
  });

  protected async enviar(): Promise<void> {
    if (!conferir(this.form) || this.enviando()) return;
    this.enviando.set(true);
    this.erro.set('');
    try {
      await this.p.enviar(this.form.getRawValue());
      this.ref.close(true);
    } catch (e) {
      this.erro.set(paraErroApi(e).problema.codigo);
    } finally {
      this.enviando.set(false);
    }
  }
}

/** Pede a senha de quem está fazendo e, no que não tem volta, também uma palavra digitada. */
@Injectable({ providedIn: 'root' })
export class ConfirmacaoForte {
  private readonly janela = inject(MatDialog);
  async pedir(data: Pedido): Promise<boolean> {
    const ref = this.janela.open(JanelaForte, { data, maxWidth: '95vw', width: '480px' });
    return (await firstValueFrom(ref.afterClosed())) === true;
  }
}
