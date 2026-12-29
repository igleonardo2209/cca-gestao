import { Component, input } from '@angular/core';
import { TelaTv } from './modelos';

/** Até três por tela. Quanto menos avisos, maior a letra. */
@Component({
  selector: 'cca-avisos-tv',
  host: { '[class]': "'n' + avisos().length" },
  template: `
    @for (a of avisos(); track a.id) {
      <article>
        <p [class.longo]="a.texto.length > 90">{{ a.texto }}</p>
      </article>
    }
  `,
  styles: `
    @use 'tv' as *;

    :host {
      --letra: #{u(3.2)};
      display: grid;
      grid-auto-rows: minmax(0, 1fr);
      gap: u(1.4);
      min-height: 0;
    }
    :host(.n1) {
      --letra: #{u(6)};
      text-align: center;
    }
    :host(.n2) {
      --letra: #{u(4.2)};
    }
    article {
      display: grid;
      align-items: center;
      min-height: 0;
      padding: u(1.4) u(3);
      overflow: hidden;
      border-left: u(1.2) solid var(--vermelho);
      border-radius: u(1.4);
      background: #fff;
      color: var(--marinho);
      box-shadow: 0 u(1) u(2.5) rgb(0 0 0 / 35%);
    }
    p {
      margin: 0;
      font-size: var(--letra);
      font-weight: 800;
      line-height: 1.25;
      white-space: pre-line;
      overflow-wrap: anywhere;
    }
    .longo {
      font-size: calc(var(--letra) * 0.78);
    }
    @include em-pe {
      :host {
        --letra: #{u(2.4)} !important;
        grid-auto-rows: auto;
      }
    }
  `,
})
export class AvisosTv {
  readonly avisos = input.required<TelaTv['avisos']>();
}
