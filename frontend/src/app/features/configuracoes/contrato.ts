import { Component, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Campo } from '../../shared/campo';
import { Estado } from '../../shared/estado';
import { TEXTO } from '../../shared/formularios';
import { Mudancas } from '../../shared/mudancas';
import { CamposCondicoes, grupoCondicoes, lerCondicoes, paraCampos } from '../matriculas/condicoes';
import { CAMPOS_CONTRATO, desconhecidos, MAX_TEXTO } from '../matriculas/texto-contrato';
import { TextoContrato } from '../matriculas/texto-corrido';
import { SecaoConfiguracao } from './secao';

/** As cláusulas e os valores que já vêm preenchidos. Contrato emitido não muda. */
@Component({
  imports: [
    CabecalhoPagina,
    Campo,
    CamposCondicoes,
    Estado,
    MatButtonModule,
    Mudancas,
    ReactiveFormsModule,
    RouterLink,
    TextoContrato,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      <cca-cabecalho-pagina
        [titulo]="t('configuracoes.ir_contrato')"
        [descricao]="t('configuracoes.contrato_descricao')"
      >
        <a mat-stroked-button routerLink="/configuracoes">{{ t('configuracoes.voltar') }}</a>
      </cca-cabecalho-pagina>
      @if (pagina.hasValue()) {
        <form class="pilha" [formGroup]="form" (ngSubmit)="salvar()" novalidate>
          <section class="cartao pilha">
            <h2>{{ t('contrato.padrao') }}</h2>
            <p class="suave">{{ t('contrato.padrao_ajuda') }}</p>
            <cca-campos-condicoes [grupo]="form.controls.padrao" />
          </section>
          <section class="cartao pilha">
            <h2>{{ t('contrato.textos') }}</h2>
            <cca-campo
              rotulo="contrato.empresa"
              [maximo]="150"
              [controle]="form.controls.empresa"
            />
            <details>
              <summary>{{ t('contrato.campos') }}</summary>
              <p>{{ t('contrato.campos_ajuda') }}</p>
              <ul class="campos">
                @for (c of campos; track c) {
                  <li>[{{ c }}]</li>
                }
              </ul>
              <p>{{ t('contrato.formato') }}</p>
            </details>
            <cca-campo
              rotulo="contrato.quadro"
              [linhas]="7"
              [maximo]="3000"
              [controle]="form.controls.quadro"
            />
            <cca-campo
              rotulo="contrato.texto"
              [linhas]="18"
              [maximo]="maximo"
              [controle]="form.controls.texto"
            />
            @if (errados().length) {
              <p class="erro" role="alert">
                {{ t('erros.campo_desconhecido', { campos: errados().join(', ') }) }}
              </p>
            }
            <h3>{{ t('configuracoes.previa') }}</h3>
            <!-- Rola por dentro: precisa receber o foco para quem usa só o teclado. -->
            <div
              class="previa"
              tabindex="0"
              role="region"
              lang="pt-BR"
              [attr.aria-label]="t('configuracoes.previa')"
            >
              <cca-texto-contrato [texto]="valores().quadro ?? ''" />
              <hr />
              <cca-texto-contrato [texto]="valores().texto ?? ''" />
            </div>
          </section>
          <div class="acoes">
            <button mat-flat-button [disabled]="salvando() || errados().length > 0">
              {{ t('configuracoes.salvar') }}
            </button>
          </div>
        </form>
        <cca-mudancas [registros]="pagina.value().historico.contrato" />
      } @else if (pagina.error()) {
        <cca-estado tipo="erro"
          ><button mat-stroked-button type="button" (click)="pagina.reload()">
            {{ t('acoes.tentar_de_novo') }}
          </button></cca-estado
        >
      } @else {
        <cca-estado tipo="carregando" />
      }
    </ng-container>
  `,
  styles: `
    summary {
      padding: 10px 0;
      font-weight: 600;
      cursor: pointer;
    }
    .campos {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin: 8px 0;
      padding: 0;
      list-style: none;
    }
    .campos li {
      padding: 4px 10px;
      border-radius: 8px;
      background: var(--realce);
      font-size: 0.875rem;
      user-select: all;
    }
    h3 {
      margin: 0;
      font-size: 1rem;
    }
    .previa {
      max-height: 420px;
      overflow: auto;
      padding: 16px;
      border: 1px solid var(--linha);
      border-radius: 8px;
      color: #000;
      background: #fff;
    }
  `,
})
export class PaginaTextoContrato extends SecaoConfiguracao {
  private readonly fb = inject(FormBuilder);
  protected readonly campos = CAMPOS_CONTRATO;
  protected readonly maximo = MAX_TEXTO;
  protected readonly form = this.fb.nonNullable.group({
    empresa: ['', TEXTO],
    quadro: ['', TEXTO],
    texto: ['', TEXTO],
    padrao: grupoCondicoes(this.fb),
  });
  protected readonly valores = toSignal(this.form.valueChanges, {
    initialValue: this.form.value,
  });
  protected readonly errados = computed(() =>
    desconhecidos(`${this.valores().quadro}\n${this.valores().texto}`),
  );

  constructor() {
    super();
    effect(() => {
      if (!this.pagina.hasValue()) return;
      const { padrao, ...textos } = this.pagina.value().contrato;
      this.form.reset({ ...textos, padrao: paraCampos(padrao) });
    });
  }

  protected salvar(): Promise<void> {
    return this.gravar('contrato', () => {
      const { empresa, quadro, texto } = this.form.getRawValue();
      return { empresa, quadro, texto, padrao: lerCondicoes(this.form.controls.padrao) };
    });
  }
}
