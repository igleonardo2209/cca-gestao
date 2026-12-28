import { Component, input } from '@angular/core';

/** Ícone decorativo a partir de um path de @mdi/js. O significado deve estar no texto ou no aria-label ao redor. */
@Component({
  selector: 'cca-icone',
  template: `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path [attr.d]="desenho()" fill="currentColor" />
  </svg>`,
  styles: `
    :host {
      display: inline-flex;
      flex: none;
      width: 1.5rem;
      height: 1.5rem;
    }
    svg {
      width: 100%;
      height: 100%;
    }
  `,
})
export class Icone {
  readonly desenho = input.required<string>();
}
