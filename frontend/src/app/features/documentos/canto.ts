import { Component } from '@angular/core';

/**
 * O canto azul e vermelho das folhas. São formas de cor cheia, uma sobre a outra, e não um degradê:
 * alguns leitores de PDF borram o degradê, e o vermelho ao lado do branco vira rosa.
 */
@Component({
  selector: 'cca-canto',
  host: { 'aria-hidden': 'true' },
  template: `
    <svg viewBox="0 0 100 100" focusable="false">
      @for (f of faixas; track f.ate) {
        <path [attr.d]="'M0 0H' + f.ate + 'L0 ' + f.ate + 'Z'" [style.fill]="f.cor" />
      }
    </svg>
  `,
  styles: `
    svg {
      display: block;
      width: 100%;
      height: 100%;
    }
  `,
})
export class Canto {
  protected readonly faixas = [
    { ate: 91, cor: 'var(--azul)' },
    { ate: 87, cor: '#fff' },
    { ate: 84, cor: 'var(--vermelho)' },
    { ate: 69, cor: '#fff' },
    { ate: 66, cor: 'var(--azul)' },
  ];
}
