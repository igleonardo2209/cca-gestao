import { HttpClient } from '@angular/common/http';
import { Component, effect, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Title } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { ambiente } from '../../config/ambiente';
import { AvisosService } from '../../core/avisos.service';
import { paraErroApi } from '../../core/erros';
import { Cargo, IDIOMAS } from '../../core/modelos';
import { PreferenciasService } from '../../core/preferencias.service';
import { SessaoService } from '../../core/sessao.service';

interface ContaDemo {
  email: string;
  senha: string;
  cargo: Cargo;
}

@Component({
  imports: [
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    ReactiveFormsModule,
    TranslocoDirective,
  ],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly avisos = inject(AvisosService);
  protected readonly sessao = inject(SessaoService);
  protected readonly preferencias = inject(PreferenciasService).atual;
  protected readonly idiomas = IDIOMAS;

  readonly voltar = input<string>();
  readonly expirada = input<string>();

  protected readonly erro = signal('');
  protected readonly enviando = signal(false);
  protected readonly mostrarSenha = signal(false);
  protected readonly contas = signal<ContaDemo[]>([]);
  protected readonly form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    senha: ['', Validators.required],
  });

  constructor() {
    inject(Title).setTitle('CCA Gestão');
    effect(() => {
      if (this.expirada()) this.erro.set('sessao_expirada');
    });
    if (ambiente.demonstracao) void this.listarContas();
  }

  protected async entrar(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.enviando()) return;
    if (this.form.invalid) {
      document.getElementById(this.form.controls.email.invalid ? 'email' : 'senha')?.focus();
      return;
    }
    this.enviando.set(true);
    this.erro.set('');
    try {
      const { email, senha } = this.form.getRawValue();
      await this.sessao.entrar(email, senha);
      await this.router.navigateByUrl(this.destino());
    } catch (e) {
      this.erro.set(paraErroApi(e).problema.codigo);
    } finally {
      this.enviando.set(false);
    }
  }

  protected entrarComo(c: ContaDemo): void {
    this.form.setValue({ email: c.email, senha: c.senha });
    void this.entrar();
  }

  protected async restaurar(): Promise<void> {
    await firstValueFrom(this.http.post('/api/demo/restaurar', null));
    await this.listarContas();
    this.erro.set('');
    this.avisos.sucesso('demo.restaurado');
  }

  /** Só aceita caminho interno, para o link de login não servir de desvio para outro site. */
  private destino(): string {
    const v = this.voltar() ?? '';
    return /^\/(?![/\\])/.test(v) ? v : '/';
  }
  private async listarContas(): Promise<void> {
    this.contas.set(await firstValueFrom(this.http.get<ContaDemo[]>('/api/demo/contas')));
  }
}
