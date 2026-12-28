import { Component, computed, effect, inject, input, resource, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Campo } from '../../shared/campo';
import { Estado } from '../../shared/estado';
import { conferir } from '../../shared/formularios';
import { TIPOS_PEDIDO, TipoPedido, TipoTitular } from './privacidade';
import { PrivacidadeService } from './privacidade.service';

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
        [titulo]="t('privacidade.novo_pedido')"
        [descricao]="t('privacidade.novo_texto')"
      >
        <a mat-stroked-button routerLink="/seguranca/lgpd">{{ t('privacidade.voltar') }}</a>
      </cca-cabecalho-pagina>
      @if (titulares.hasValue()) {
        <form class="cartao pilha" [formGroup]="form" (ngSubmit)="salvar()" novalidate>
          <mat-form-field appearance="outline">
            <mat-label>{{ t('privacidade.o_que') }}</mat-label>
            <select matNativeControl formControlName="tipo">
              @for (x of tipos; track x) {
                <option [value]="x">{{ t('privacidade.P_' + x) }}</option>
              }
            </select>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>{{ t('privacidade.grupo') }}</mat-label>
            <select matNativeControl formControlName="grupo">
              @for (x of grupos; track x) {
                <option [value]="x">{{ t('privacidade.G_' + x) }}</option>
              }
            </select>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>{{ t('privacidade.titular') }}</mat-label>
            <select matNativeControl formControlName="pessoa">
              <option value=""></option>
              @for (x of doGrupo(); track x.id) {
                <option [value]="x.id">
                  {{ x.nome }}{{ x.codigo ? ' (' + x.codigo + ')' : '' }}
                </option>
              }
            </select>
            <mat-error>{{ t('campos.required') }}</mat-error>
          </mat-form-field>
          <cca-campo
            rotulo="privacidade.solicitante"
            ajuda="privacidade.solicitante_ajuda"
            [controle]="form.controls.solicitante"
          />
          <cca-campo
            rotulo="privacidade.detalhe"
            [linhas]="3"
            [maximo]="1000"
            [controle]="form.controls.detalhe"
          />
          <p class="suave">{{ t('privacidade.identidade') }}</p>
          <div>
            <button mat-flat-button [disabled]="ocupado()">{{ t('privacidade.registrar') }}</button>
          </div>
        </form>
      } @else if (titulares.error()) {
        <cca-estado tipo="erro"
          ><button mat-stroked-button type="button" (click)="titulares.reload()">
            {{ t('acoes.tentar_de_novo') }}
          </button></cca-estado
        >
      } @else {
        <cca-estado tipo="carregando" />
      }
    </ng-container>
  `,
  styles: `
    form {
      max-width: 640px;
    }
  `,
})
export class NovoPedidoLgpd {
  private readonly servico = inject(PrivacidadeService);
  private readonly avisos = inject(AvisosService);
  private readonly router = inject(Router);
  /** Vindo da lista de prazo vencido. */
  readonly aluno = input<string>();
  protected readonly tipos = TIPOS_PEDIDO;
  protected readonly grupos: TipoTitular[] = ['alunos', 'responsaveis', 'equipe'];
  protected readonly ocupado = signal(false);
  protected readonly titulares = resource({ loader: () => this.servico.titulares() });
  protected readonly form = inject(FormBuilder).nonNullable.group({
    tipo: 'ACESSO' as TipoPedido,
    grupo: 'alunos' as TipoTitular,
    pessoa: ['', Validators.required],
    solicitante: '',
    detalhe: '',
  });
  private readonly grupo = toSignal(this.form.controls.grupo.valueChanges, {
    initialValue: 'alunos' as TipoTitular,
  });
  protected readonly doGrupo = computed(() =>
    (this.titulares.hasValue() ? this.titulares.value() : [])
      .filter((x) => x.tipo === this.grupo())
      .sort((a, b) => a.nome.localeCompare(b.nome)),
  );

  constructor() {
    effect(() => {
      const id = this.aluno();
      if (id) this.form.patchValue({ tipo: 'EXCLUSAO', pessoa: id });
    });
    // O número escolhido em um grupo não vale no outro.
    effect((limpar) => {
      const s = this.form.controls.grupo.valueChanges.subscribe(() =>
        this.form.controls.pessoa.reset(),
      );
      limpar(() => s.unsubscribe());
    });
  }

  protected async salvar(): Promise<void> {
    if (!conferir(this.form) || this.ocupado()) return;
    this.ocupado.set(true);
    const { tipo, grupo, pessoa, solicitante, detalhe } = this.form.getRawValue();
    try {
      const p = await this.servico.registrar({
        tipo,
        titular: { tipo: grupo, id: Number(pessoa) },
        solicitante,
        detalhe,
      });
      this.avisos.sucesso('privacidade.registrado');
      await this.router.navigate(['/seguranca/lgpd', p.id]);
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupado.set(false);
    }
  }
}
