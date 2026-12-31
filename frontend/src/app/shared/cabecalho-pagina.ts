import { Component, effect, inject, input } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { MENU } from '../config/menu';
import { Icone } from './icone';
import { Voltar } from './voltar';

const moduloDe = (url: string) =>
  MENU.flatMap((g) => g.itens).find((i) => i.rota === `/${url.split(/[/?#]/)[1]}`);

/** Módulo, título da página (também o da aba do navegador), explicação curta e ações. */
@Component({
  selector: 'cca-cabecalho-pagina',
  imports: [Icone, TranslocoDirective, Voltar],
  host: { '[class.ao-lado]': 'aoLado()' },
  template: `
    <div class="titulo">
      <div class="acima">
        <cca-voltar />
        @if (modulo; as m) {
          <p class="modulo suave" *transloco="let t">
            <cca-icone [desenho]="m.icone" />{{ t('modulos.' + m.id) }}
          </p>
        }
      </div>
      <h1>{{ titulo() }}</h1>
      @if (descricao()) {
        <p class="descricao">{{ descricao() }}</p>
      }
    </div>
    <div class="acoes"><ng-content /></div>
  `,
  styles: `
    :host {
      display: flex;
      flex-wrap: wrap;
      gap: 14px 40px;
      align-items: flex-end;
      padding-bottom: 8px;
    }
    .titulo {
      flex: 1 1 100%;
    }
    /* O botão Voltar e o nome da área, acima do título. */
    .acima {
      display: flex;
      gap: 12px;
      align-items: center;
    }
    .acima:has(p) {
      margin-bottom: 14px;
    }
    .acima:has(button) {
      margin: -6px 0 10px;
    }
    .modulo {
      display: flex;
      gap: 8px;
      align-items: center;
      margin: 0;
      font-size: 0.9375rem;
    }
    .modulo cca-icone {
      width: 1.125rem;
      height: 1.125rem;
    }
    /* O traço vermelho sob o começo do título. */
    h1::after {
      content: '';
      display: block;
      width: 28px;
      height: 3px;
      margin: 4px 0 6px 3px;
      border-radius: 2px;
      background: var(--marca);
    }
    .descricao {
      max-width: min(60ch, 44%);
      font-size: 1.0625rem;
      color: var(--suave);
    }
    .acoes:empty {
      display: none;
    }
    /* Ações na linha do título, sem descer o conteúdo. */
    @media (min-width: 1200px) {
      :host(.ao-lado) {
        display: grid;
        grid-template-columns: auto 1fr;
        gap: 0 36px;
      }
      :host(.ao-lado) .titulo {
        display: contents;
      }
      :host(.ao-lado) .acima,
      :host(.ao-lado) .descricao {
        grid-column: 1 / -1;
      }
      :host(.ao-lado) .acoes {
        grid-area: 2 / 2;
        align-self: center;
      }
    }
    @media (max-width: 767px) {
      .descricao {
        max-width: none;
      }
      h1 {
        font-size: 1.625rem;
      }
    }
    @media print {
      .acima,
      h1::after {
        display: none;
      }
    }
  `,
})
export class CabecalhoPagina {
  readonly titulo = input.required<string>();
  readonly descricao = input('');
  /** Para poucos botões e título curto: ficam ao lado dele nas telas largas. */
  readonly aoLado = input(false);

  /** Páginas fora do menu, como Minha conta, ficam sem esta linha. */
  protected readonly modulo = moduloDe(inject(Router).url);

  constructor() {
    const pagina = inject(Title);
    effect(() => pagina.setTitle(`${this.titulo()} · CCA`));
  }
}
