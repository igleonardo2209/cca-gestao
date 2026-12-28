import { Component, input } from '@angular/core';

@Component({
  selector: 'cca-etiqueta',
  template: `<ng-content />`,
  host: { '[class]': 'tom()' },
  styles: `
    :host {
      display: inline-block;
      padding: 2px 10px;
      border-radius: 8px;
      background: var(--superficie);
      font-size: 0.8125rem;
      font-weight: 600;
      max-width: 100%;
      white-space: nowrap;
      border: 1px solid currentColor;
      color: var(--suave);
    }
    :host(.sucesso) {
      color: var(--sucesso);
    }
    :host(.aviso) {
      color: var(--aviso);
    }
    :host(.erro) {
      color: var(--erro);
    }
  `,
})
export class Etiqueta {
  readonly tom = input<'neutro' | 'sucesso' | 'aviso' | 'erro'>('neutro');
}
