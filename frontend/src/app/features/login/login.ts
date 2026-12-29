import { HttpClient } from '@angular/common/http';
import { Component, effect, inject, input, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  FormControl,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Title } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import {
  mdiAccountOutline,
  mdiAccountTieOutline,
  mdiClipboardTextOutline,
  mdiEyeOffOutline,
  mdiEyeOutline,
  mdiHumanMaleBoard,
  mdiHumanMaleBoardPoll,
  mdiLockOutline,
  mdiPhoneOutline,
  mdiShieldKeyOutline,
  mdiTelevision,
  mdiWeatherNight,
  mdiWeatherSunny,
} from '@mdi/js';
import { firstValueFrom } from 'rxjs';
import { ambiente } from '../../config/ambiente';
import { ConfirmacaoService } from '../../shared/confirmacao';
import { AvisosService } from '../../core/avisos.service';
import { paraErroApi } from '../../core/erros';
import { Cargo, IDIOMAS } from '../../core/modelos';
import { PreferenciasService } from '../../core/preferencias.service';
import { SessaoService } from '../../core/sessao.service';
import { Icone } from '../../shared/icone';
import { validaUsuario } from '../../shared/formularios';

interface ContaDemo {
  email: string;
  senha: string;
  cargo: Cargo;
}

@Component({
  imports: [
    Icone,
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
  private readonly confirmacao = inject(ConfirmacaoService);
  protected readonly sessao = inject(SessaoService);
  protected readonly preferencias = inject(PreferenciasService).atual;
  protected readonly idiomas = IDIOMAS;
  /** O nome do idioma continua no botão, para o leitor de tela. */
  protected readonly bandeiras: Record<(typeof IDIOMAS)[number]['codigo'], string> = {
    'pt-BR': 'br',
    en: 'us',
    es: 'es',
  };
  protected readonly icones = {
    pessoa: mdiAccountOutline,
    senha: mdiLockOutline,
    mostrar: mdiEyeOutline,
    ocultar: mdiEyeOffOutline,
    codigo: mdiShieldKeyOutline,
    lua: mdiWeatherNight,
    sol: mdiWeatherSunny,
    DIRECAO: mdiAccountTieOutline,
    COORDENACAO: mdiClipboardTextOutline,
    COORDENACAO_PROFESSOR: mdiHumanMaleBoardPoll,
    SECRETARIA: mdiPhoneOutline,
    PROFESSOR: mdiHumanMaleBoard,
    PAINEL: mdiTelevision,
  } satisfies Record<Cargo, string> & Record<string, string>;

  readonly voltar = input<string>();
  readonly expirada = input<string>();

  protected readonly erro = signal('');
  protected readonly enviando = signal(false);
  protected readonly mostrarSenha = signal(false);
  protected readonly contas = signal<ContaDemo[]>([]);
  protected readonly form = inject(FormBuilder).nonNullable.group({
    email: [
      '',
      [
        Validators.required,
        // As pessoas entram com e-mail; o painel, com nome de usuário.
        (c: AbstractControl<string>) =>
          c.value.includes('@') ? Validators.email(c) : validaUsuario(c),
      ],
    ],
    senha: ['', Validators.required],
  });

  protected readonly etapa = signal<'senha' | 'codigo'>('senha');
  protected readonly codigo = new FormControl('', {
    nonNullable: true,
    validators: Validators.required,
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
      if (await this.sessao.entrar(email, senha)) await this.router.navigateByUrl(this.destino());
      else this.pedirCodigo();
    } catch (e) {
      this.erro.set(paraErroApi(e).problema.codigo);
    } finally {
      this.enviando.set(false);
    }
  }

  private pedirCodigo(): void {
    this.form.controls.senha.reset();
    this.codigo.reset();
    this.etapa.set('codigo');
    setTimeout(() => document.getElementById('codigo')?.focus());
  }
  protected voltarSenha(): void {
    this.erro.set('');
    this.etapa.set('senha');
  }
  protected async confirmarCodigo(): Promise<void> {
    this.codigo.markAsTouched();
    if (this.codigo.invalid || this.enviando()) return;
    this.enviando.set(true);
    this.erro.set('');
    try {
      await this.sessao.entrarComCodigo(this.codigo.value);
      await this.router.navigateByUrl(this.destino());
    } catch (e) {
      const { codigo } = paraErroApi(e).problema;
      // Só o código errado deixa tentar de novo aqui.
      if (codigo !== 'codigo_incorreto') this.voltarSenha();
      this.erro.set(codigo);
    } finally {
      this.enviando.set(false);
    }
  }

  protected entrarComo(c: ContaDemo): void {
    this.form.setValue({ email: c.email, senha: c.senha });
    void this.entrar();
  }

  protected async restaurar(): Promise<void> {
    const sim = await this.confirmacao.perguntar({
      titulo: 'demo.restaurar_titulo',
      texto: 'demo.restaurar_texto',
      confirmar: 'demo.restaurar',
    });
    if (!sim) return;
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
