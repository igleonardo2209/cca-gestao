import { Component, input } from '@angular/core';

/** Emoji da turma num quadro; sem emoji, a primeira letra do nome. */
@Component({
  selector: 'cca-selo-turma',
  template: `{{ emoji() || nome().charAt(0) }}`,
  host: { 'aria-hidden': 'true' },
  styles: `
    :host {
      display: grid;
      place-items: center;
      flex: none;
      width: 44px;
      height: 44px;
      border-radius: 12px;
      background: var(--realce);
      font-size: 1.375rem;
      font-weight: 600;
    }
  `,
})
export class SeloTurma {
  readonly emoji = input.required<string>();
  readonly nome = input.required<string>();
}
