import { Component, effect, inject, input } from '@angular/core';
import { Title } from '@angular/platform-browser';

/** Título da página (também o da aba do navegador), explicação curta e ações à direita. */
@Component({
  selector: 'cca-cabecalho-pagina',
  template: `
    <div>
      <h1>{{ titulo() }}</h1>
      @if (descricao()) {
        <p class="suave">{{ descricao() }}</p>
      }
    </div>
    <div class="acoes"><ng-content /></div>
  `,
  styles: `
    :host {
      display: flex;
      flex-wrap: wrap;
      gap: 12px 24px;
      justify-content: space-between;
      align-items: start;
    }
    p {
      margin-top: 4px;
      max-width: 65ch;
    }
  `,
})
export class CabecalhoPagina {
  readonly titulo = input.required<string>();
  readonly descricao = input('');

  constructor() {
    const pagina = inject(Title);
    effect(() => pagina.setTitle(`${this.titulo()} · CCA`));
  }
}
