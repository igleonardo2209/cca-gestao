import { Component, inject, signal } from '@angular/core';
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
import { IDIOMAS, Preferencias, TAMANHOS_TEXTO, Tema } from '../../core/modelos';
import { PreferenciasService } from '../../core/preferencias.service';
import { SessaoService } from '../../core/sessao.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';

function senhasIguais(g: AbstractControl): ValidationErrors | null {
  const repetir = g.get('repetir')!;
  const iguais = g.get('nova')!.value === repetir.value;
  if (!iguais && !repetir.hasError('required')) repetir.setErrors({ diferente: true });
  else if (iguais && repetir.hasError('diferente')) repetir.setErrors(null);
  return null;
}

@Component({
  imports: [
    CabecalhoPagina,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    ReactiveFormsModule,
    TranslocoDirective,
  ],
  templateUrl: './conta.html',
  styleUrl: './conta.scss',
})
export class Conta {
  private readonly avisos = inject(AvisosService);
  protected readonly sessao = inject(SessaoService);
  protected readonly preferencias = inject(PreferenciasService).atual;
  protected readonly idiomas = IDIOMAS;
  protected readonly tamanhos = TAMANHOS_TEXTO;
  protected readonly temas: Tema[] = ['claro', 'escuro'];
  protected readonly salvando = signal(false);
  protected readonly erro = signal('');
  protected readonly form = inject(FormBuilder).nonNullable.group(
    {
      atual: ['', Validators.required],
      nova: ['', [Validators.required, Validators.minLength(12)]],
      repetir: ['', Validators.required],
    },
    { validators: senhasIguais },
  );

  protected async preferir(p: Partial<Preferencias>): Promise<void> {
    await this.sessao.preferir(p).catch((e) => this.avisos.erro(e));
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
    } catch (e) {
      this.erro.set(paraErroApi(e).problema.codigo);
    } finally {
      this.salvando.set(false);
    }
  }
}
