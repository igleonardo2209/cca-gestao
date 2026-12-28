import { Component, computed, effect, inject, output, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  FormGroupDirective,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslocoDirective } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { paraErroApi } from '../../core/erros';
import { SessaoService } from '../../core/sessao.service';

function senhasIguais(g: AbstractControl): ValidationErrors | null {
  const repetir = g.get('repetir')!;
  const iguais = g.get('nova')!.value === repetir.value;
  if (!iguais && !repetir.hasError('required')) repetir.setErrors({ diferente: true });
  else if (iguais && repetir.hasError('diferente')) repetir.setErrors(null);
  return null;
}

/** Troca da própria senha, com o tamanho mínimo que a escola definiu. */
@Component({
  selector: 'cca-form-senha',
  imports: [
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    ReactiveFormsModule,
    TranslocoDirective,
  ],
  template: `
    <form
      class="pilha"
      [formGroup]="form"
      #f="ngForm"
      (ngSubmit)="trocarSenha(f)"
      novalidate
      *transloco="let t"
    >
      <h2>{{ t('conta.trocar_senha') }}</h2>
      @if (erro()) {
        <p class="erro" role="alert">{{ t('erros.' + erro()) }}</p>
      }
      <mat-form-field appearance="outline">
        <mat-label>{{ t('conta.senha_atual') }}</mat-label>
        <input
          matInput
          id="atual"
          type="password"
          formControlName="atual"
          autocomplete="current-password"
        />
        <mat-error>{{ t('conta.informe_atual') }}</mat-error>
      </mat-form-field>
      <mat-form-field appearance="outline">
        <mat-label>{{ t('conta.senha_nova') }}</mat-label>
        <input
          matInput
          id="nova"
          type="password"
          formControlName="nova"
          autocomplete="new-password"
        />
        <mat-hint>{{ t('conta.minimo', { n: minimo() }) }}</mat-hint>
        <mat-error>{{ t('conta.minimo', { n: minimo() }) }}</mat-error>
      </mat-form-field>
      <mat-form-field appearance="outline">
        <mat-label>{{ t('conta.repetir') }}</mat-label>
        <input
          matInput
          id="repetir"
          type="password"
          formControlName="repetir"
          autocomplete="new-password"
        />
        <mat-error>{{ t('conta.diferente') }}</mat-error>
      </mat-form-field>
      <div>
        <button mat-flat-button type="submit" [disabled]="salvando()">
          {{ t('conta.salvar_senha') }}
        </button>
      </div>
    </form>
  `,
  styles: `
    form {
      max-width: 440px;
    }
    .erro {
      font-weight: 600;
    }
  `,
})
export class FormSenha {
  private readonly avisos = inject(AvisosService);
  private readonly sessao = inject(SessaoService);
  readonly trocada = output();
  protected readonly minimo = computed(() => this.sessao.atual()?.parametros.senhaMinimo ?? 12);
  protected readonly salvando = signal(false);
  protected readonly erro = signal('');
  protected readonly form = inject(FormBuilder).nonNullable.group(
    {
      atual: ['', Validators.required],
      nova: ['', Validators.required],
      repetir: ['', Validators.required],
    },
    { validators: senhasIguais },
  );

  constructor() {
    effect(() => {
      const { nova } = this.form.controls;
      nova.setValidators([Validators.required, Validators.minLength(this.minimo())]);
      nova.updateValueAndValidity();
    });
  }

  protected async trocarSenha(diretiva: FormGroupDirective): Promise<void> {
    if (this.salvando()) return;
    if (this.form.invalid) {
      const primeiro = (['atual', 'nova', 'repetir'] as const).find(
        (c) => this.form.controls[c].invalid,
      );
      document.getElementById(primeiro!)?.focus();
      return;
    }
    this.salvando.set(true);
    this.erro.set('');
    try {
      const { atual, nova } = this.form.getRawValue();
      await this.sessao.trocarSenha(atual, nova);
      diretiva.resetForm();
      this.avisos.sucesso('conta.senha_trocada');
      this.trocada.emit();
    } catch (e) {
      this.erro.set(paraErroApi(e).problema.codigo);
    } finally {
      this.salvando.set(false);
    }
  }
}
