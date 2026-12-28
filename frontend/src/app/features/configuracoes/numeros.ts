import { Component, computed, effect, input } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Campo } from '../../shared/campo';
import { Estado } from '../../shared/estado';
import { Mudancas } from '../../shared/mudancas';
import { LIMITES_REGRAS, LIMITES_SEGURANCA, Regras, Seguranca } from './modelos';
import { SecaoConfiguracao } from './secao';

const LIMITES: Record<'regras' | 'seguranca', Record<string, readonly [number, number]>> = {
  regras: LIMITES_REGRAS,
  seguranca: LIMITES_SEGURANCA,
};
const inteiroEntre =
  ([min, max]: readonly [number, number]) =>
  ({ value }: AbstractControl) => {
    const texto = String(value ?? '').trim();
    if (!texto) return { required: true };
    return /^\d+$/.test(texto) && Number(texto) >= min && Number(texto) <= max
      ? null
      : { faixa: true };
  };

/** Seções feitas só de números: regras acadêmicas e segurança. */
@Component({
  imports: [
    CabecalhoPagina,
    Campo,
    Estado,
    MatButtonModule,
    Mudancas,
    ReactiveFormsModule,
    RouterLink,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      <cca-cabecalho-pagina
        [titulo]="t('configuracoes.ir_' + secao())"
        [descricao]="t('configuracoes.' + secao() + '_descricao')"
      >
        <a mat-stroked-button routerLink="/configuracoes">{{ t('configuracoes.voltar') }}</a>
      </cca-cabecalho-pagina>
      @if (pagina.hasValue()) {
        <form class="pilha" [formGroup]="form" (ngSubmit)="salvar()" novalidate>
          <section class="cartao pilha">
            @for (c of campos(); track c.id) {
              <div class="linha">
                <div>
                  <strong>{{ t('configuracoes.' + c.id) }}</strong>
                  <p class="suave">{{ t('configuracoes.' + c.id + '_ajuda') }}</p>
                </div>
                <cca-campo
                  [rotulo]="'configuracoes.' + c.id + '_unidade'"
                  tipo="number"
                  [descricao]="
                    t('configuracoes.' + c.id) + ', ' + t('configuracoes.' + c.id + '_unidade')
                  "
                  [controle]="controle(c.id)"
                />
                <small class="suave">{{
                  t('configuracoes.faixa', { min: c.min, max: c.max })
                }}</small>
              </div>
            }
          </section>
          @if (secao() === 'seguranca') {
            <section class="cartao">
              <p>{{ t('configuracoes.bloqueio') }}</p>
            </section>
          }
          <div class="acoes">
            <button mat-flat-button [disabled]="salvando()">
              {{ t('configuracoes.salvar') }}
            </button>
          </div>
        </form>
        <cca-mudancas [registros]="pagina.value().historico[secao()]" />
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
    .linha {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 160px 90px;
      gap: 4px 24px;
      align-items: center;
    }
    .linha + .linha {
      padding-top: 16px;
      border-top: 1px solid var(--linha);
    }
    @media (max-width: 700px) {
      .linha {
        grid-template-columns: minmax(0, 1fr) 90px;
        gap: 8px 16px;
      }
      .linha > div {
        grid-column: 1 / -1;
      }
    }
  `,
})
export class PaginaNumeros extends SecaoConfiguracao {
  readonly secao = input.required<'regras' | 'seguranca'>();
  protected readonly form = new FormGroup<Record<string, FormControl>>({});
  protected readonly campos = computed(() =>
    Object.entries(LIMITES[this.secao()]).map(([id, [min, max]]) => ({ id, min, max })),
  );
  protected readonly controle = (id: string) => this.form.controls[id];

  constructor() {
    super();
    effect(() => {
      if (!this.pagina.hasValue()) return;
      const valores = this.pagina.value()[this.secao()] as Record<string, number>;
      for (const { id, min, max } of this.campos())
        this.form.setControl(
          id,
          new FormControl(valores[id], { validators: inteiroEntre([min, max]) }),
        );
      this.form.markAsPristine();
    });
  }

  protected salvar(): Promise<void> {
    return this.gravar(
      this.secao(),
      () =>
        Object.fromEntries(
          Object.entries(this.form.getRawValue()).map(([k, v]) => [k, Number(v)]),
        ) as Regras & Seguranca,
    );
  }
}
