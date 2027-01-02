import { Component, computed, effect, inject, input, resource } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { Cargo } from '../../core/modelos';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Campo } from '../../shared/campo';
import { ConfirmacaoService } from '../../shared/confirmacao';
import { Estado } from '../../shared/estado';
import { conferir, confirmarSaida } from '../../shared/formularios';
import { ConfirmacaoForte } from '../seguranca/confirmacao-forte';
import { camposDeIdentificacao, sugerirUsuario } from './identificacao';
import { SenhaProvisoria } from './janela-senha';
import { acessoTotal, CARGOS_DE_ACESSO, ComSenha } from './modelos';
import { UsuariosService } from './usuarios.service';

/** Dá acesso a quem já está cadastrado na equipe. */
@Component({
  imports: [
    CabecalhoPagina,
    Campo,
    Estado,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    ReactiveFormsModule,
    RouterLink,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      <cca-cabecalho-pagina
        [titulo]="t('usuarios.novo')"
        [descricao]="t('usuarios.novo_descricao')"
      />
      @if (pessoas.isLoading()) {
        <cca-estado tipo="carregando" />
      } @else if (pessoas.error()) {
        <cca-estado tipo="erro"
          ><button mat-stroked-button type="button" (click)="pessoas.reload()">
            {{ t('acoes.tentar_de_novo') }}
          </button></cca-estado
        >
      } @else if (!pessoas.value()?.length) {
        <section class="cartao pilha">
          <p>{{ t('usuarios.todos_com_acesso') }}</p>
          <div class="acoes">
            <a mat-stroked-button routerLink="/funcionarios/novo">{{
              t('equipe.novo_funcionarios')
            }}</a>
            <a mat-stroked-button routerLink="/professores/novo">{{
              t('equipe.novo_professores')
            }}</a>
          </div>
        </section>
      } @else {
        <form class="pilha" [formGroup]="form" (ngSubmit)="salvar()" novalidate>
          <section class="cartao pilha">
            <div class="grade">
              <mat-form-field appearance="outline">
                <mat-label>{{ t('usuarios.pessoa') }}</mat-label>
                <select matNativeControl formControlName="colaboradorId" (change)="sugerir()">
                  @for (p of pessoas.value(); track p.id) {
                    <option [ngValue]="p.id">{{ p.nome }} ({{ p.codigo }})</option>
                  }
                </select>
                <mat-hint>{{ t('usuarios.pessoa_ajuda') }}</mat-hint>
                <mat-error>{{ t('campos.required') }}</mat-error>
              </mat-form-field>
              <cca-campo
                rotulo="login.email"
                ajuda="usuarios.email_ajuda"
                tipo="email"
                [controle]="form.controls.email"
              />
              <cca-campo
                rotulo="usuarios.tv_usuario"
                ajuda="usuarios.usuario_ajuda"
                [maximo]="30"
                [controle]="form.controls.usuario"
              />
              <mat-form-field appearance="outline">
                <mat-label>{{ t('equipe.cargo') }}</mat-label>
                <select matNativeControl formControlName="cargo">
                  @for (c of cargos; track c) {
                    <option [ngValue]="c">{{ t('cargos.' + c) }}</option>
                  }
                </select>
                <mat-error>{{ t('campos.required') }}</mat-error>
              </mat-form-field>
            </div>
            <p class="suave">{{ t('usuarios.cargo_ajuda') }}</p>
            @if (total(); as cargo) {
              <p role="status">
                {{ t('usuarios.aviso_direcao', { cargo: t('cargos.' + cargo) }) }}
              </p>
            }
          </section>
          <div class="acoes">
            <button mat-flat-button>{{ t('usuarios.criar') }}</button>
            <a mat-stroked-button routerLink="/usuarios">{{ t('acoes.cancelar') }}</a>
          </div>
        </form>
      }
    </ng-container>
  `,
})
export class UsuarioForm {
  private readonly servico = inject(UsuariosService);
  private readonly forte = inject(ConfirmacaoForte);
  private readonly confirmacao = inject(ConfirmacaoService);
  private readonly senha = inject(SenhaProvisoria);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  /** Quem acabou de ser cadastrado na equipe já vem escolhido. */
  readonly pessoa = input<string>();
  protected readonly cargos = CARGOS_DE_ACESSO;
  protected readonly pessoas = resource({ loader: () => this.servico.semAcesso() });
  protected readonly form = this.fb.group({
    colaboradorId: this.fb.control<number | null>(null, Validators.required),
    ...camposDeIdentificacao(),
    cargo: this.fb.control<Cargo | null>(null, Validators.required),
  });
  private readonly valores = toSignal(this.form.valueChanges);
  protected readonly total = computed(() => {
    const cargo = this.valores()?.cargo;
    return cargo && acessoTotal(cargo) ? cargo : null;
  });

  constructor() {
    effect(() => {
      const id = Number(this.pessoa());
      if (!this.pessoas.hasValue() || !this.pessoas.value().some((p) => p.id === id)) return;
      this.form.controls.colaboradorId.setValue(id);
      this.sugerir();
    });
  }

  /** Traz o que o cadastro já tem; tudo pode ser mudado. */
  protected sugerir(): void {
    const p = this.pessoas.value()?.find((x) => x.id === this.form.value.colaboradorId);
    if (!p) return;
    const usuario = p.email ? '' : sugerirUsuario(p.nome);
    this.form.patchValue({ email: p.email, usuario, cargo: p.cargo });
  }

  protected async salvar(): Promise<void> {
    if (!conferir(this.form)) return;
    const { colaboradorId, email, usuario, cargo } = this.form.getRawValue();
    let r: ComSenha | undefined;
    await this.forte.pedir({
      titulo: 'usuarios.criar_titulo',
      texto: 'usuarios.criar_texto',
      confirmar: 'usuarios.criar',
      dados: { nome: this.pessoas.value()?.find((p) => p.id === colaboradorId)?.nome },
      enviar: async ({ senha }) => {
        r = await this.servico.criar(colaboradorId!, { email, usuario, cargo: cargo!, senha });
      },
    });
    if (!r) return;
    this.form.markAsPristine();
    await this.senha.mostrar(r);
    await this.router.navigate(['/usuarios', r.usuario.id], { replaceUrl: true });
  }

  podeSair = () => confirmarSaida(this.form, this.confirmacao);
}
