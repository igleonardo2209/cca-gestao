import { Component, computed, effect, inject, input, resource, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Campo } from '../../shared/campo';
import { CamposEndereco } from '../../shared/campos-endereco';
import { ConfirmacaoService } from '../../shared/confirmacao';
import { Estado } from '../../shared/estado';
import { validaTelefone } from '../../shared/formatos';
import {
  conferir,
  confirmarSaida,
  grupoEndereco,
  paraEnvio,
  paraFormulario,
  TEXTO,
} from '../../shared/formularios';
import { AlunosService } from './alunos.service';

@Component({
  imports: [
    CabecalhoPagina,
    Campo,
    CamposEndereco,
    Estado,
    MatButtonModule,
    ReactiveFormsModule,
    RouterLink,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      @if (pagina.isLoading()) {
        <cca-estado tipo="carregando" />
      } @else if (dados()) {
        @let r = dados()!;
        <cca-cabecalho-pagina [titulo]="r.nome" [descricao]="t('responsaveis.vale_para_todos')" />
        <form class="pilha" [formGroup]="form" (ngSubmit)="salvar()" novalidate>
          <section class="cartao pilha">
            <h2>{{ t('responsaveis.contato') }}</h2>
            <div class="grade">
              <cca-campo rotulo="pessoas.nome" [controle]="form.controls.nome" />
              <cca-campo
                rotulo="pessoas.telefone"
                mascara="telefone"
                [maximo]="15"
                [controle]="form.controls.telefone"
              />
              <cca-campo rotulo="pessoas.email" tipo="email" [controle]="form.controls.email" />
            </div>
          </section>
          <section class="cartao pilha">
            <h2>{{ t('pessoas.endereco') }}</h2>
            <cca-campos-endereco [grupo]="form.controls.endereco" />
          </section>
          <section class="cartao pilha">
            <h2>{{ t('modulos.alunos') }}</h2>
            <ul class="itens">
              @for (a of r.alunos; track a.id) {
                <li>
                  <span
                    ><a class="ir" [routerLink]="['/alunos', a.id]">{{ a.nome }}</a>
                    <span class="suave"
                      >{{ a.codigo }} · {{ t('parentescos.' + a.parentesco) }}</span
                    ></span
                  >
                </li>
              } @empty {
                <li class="suave">{{ t('responsaveis.sem_alunos') }}</li>
              }
            </ul>
          </section>
          <div class="acoes">
            <button mat-flat-button [disabled]="salvando()">{{ t('responsaveis.salvar') }}</button>
            <a mat-stroked-button routerLink="/alunos/responsaveis">{{
              t('responsaveis.voltar')
            }}</a>
          </div>
        </form>
      } @else {
        <cca-estado tipo="erro"
          ><button mat-stroked-button (click)="pagina.reload()">
            {{ t('acoes.tentar_de_novo') }}
          </button></cca-estado
        >
      }
    </ng-container>
  `,
})
export class PaginaResponsavel {
  private readonly servico = inject(AlunosService);
  private readonly avisos = inject(AvisosService);
  private readonly confirmacao = inject(ConfirmacaoService);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  readonly id = input.required<string>();

  protected readonly salvando = signal(false);
  protected readonly pagina = resource({
    params: () => Number(this.id()),
    loader: ({ params }) => this.servico.responsavel(params),
  });
  protected readonly dados = computed(() =>
    this.pagina.hasValue() ? this.pagina.value() : undefined,
  );
  protected readonly form = this.fb.nonNullable.group({
    nome: ['', TEXTO],
    telefone: ['', validaTelefone],
    email: ['', Validators.email],
    endereco: grupoEndereco(this.fb),
  });

  constructor() {
    effect(() => {
      const r = this.dados();
      if (r) this.form.patchValue(paraFormulario(r));
    });
  }

  protected async salvar(): Promise<void> {
    if (this.salvando() || !conferir(this.form)) return;
    this.salvando.set(true);
    try {
      await this.servico.gravarResponsavel(Number(this.id()), paraEnvio(this.form.getRawValue()));
      this.form.markAsPristine();
      this.avisos.sucesso('responsaveis.salvo');
      await this.router.navigate(['/alunos/responsaveis']);
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.salvando.set(false);
    }
  }

  podeSair = () => confirmarSaida(this.form, this.confirmacao);
}
