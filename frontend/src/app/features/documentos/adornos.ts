import { Component } from '@angular/core';
import { AGUIA } from './aguia';

/**
 * Enfeites do certificado, atrás do texto: roseta e águia ao centro, arabescos nos dois cantos
 * que não têm a faixa da escola. Só cores cheias, sem degradê nem transparência (ver Canto).
 */
@Component({
  selector: 'cca-adornos',
  host: { 'aria-hidden': 'true' },
  template: `
    <svg class="fundo" viewBox="-200 -200 400 400" focusable="false">
      @for (g of giros; track g) {
        <ellipse rx="196" ry="74" [attr.transform]="'rotate(' + g + ')'" />
      }
      <path [attr.d]="aguia" transform="translate(-144 -96) scale(0.3)" />
    </svg>
    @for (canto of ['direita', 'esquerda']; track canto) {
      <svg [class]="'arabesco ' + canto" viewBox="0 0 100 100" focusable="false">
        @for (lado of ['', 'matrix(0 1 1 0 0 0)']; track lado) {
          <g [attr.transform]="lado || null">
            <path
              class="traco"
              d="M5 5C22 3 38 5 50 13C62 21 61 34 51 35C43 36 39 28 45 24C49 22 52 25 50 28"
            />
            <path
              class="traco fino"
              d="M44 9.500C60 3 78 4 86 11C92 17 87 25 80 22C76 20 78 15 82 16.500"
            />
            <path class="folha" d="M22 5C28 9 30 15 27 21C21 17 19 11 22 5Z" />
            <path class="folha" d="M61 6C66 9 68 14 66 19C61 16 59 11 61 6Z" />
            <circle class="folha" cx="96" cy="7" r="1.6" />
          </g>
        }
        <path class="folha" d="M5 5C17 9 26 17 33 33C17 26 9 17 5 5Z" />
        <circle class="folha" cx="38" cy="38" r="2.200" />
      </svg>
    }
  `,
  styles: `
    svg {
      position: absolute;
      display: block;
    }
    .fundo {
      top: 50%;
      left: 50%;
      width: 58cqw;
      translate: -50% -50%;
      fill: none;
      stroke: #edf0f8;
      stroke-width: 0.8;
    }
    .fundo path {
      fill: #edf0f8;
      stroke: none;
    }
    .arabesco {
      width: var(--arabesco);
      height: var(--arabesco);
    }
    .direita {
      top: 3.4cqw;
      right: 3.4cqw;
      transform: scaleX(-1);
    }
    .esquerda {
      bottom: 3.4cqw;
      left: 3.4cqw;
      transform: scaleY(-1);
    }
    .traco {
      fill: none;
      stroke: #c99a2e;
      stroke-width: 1.7;
      stroke-linecap: round;
    }
    .fino {
      stroke-width: 1.1;
    }
    .folha {
      fill: #c99a2e;
    }
  `,
})
export class Adornos {
  protected readonly aguia = AGUIA;
  protected readonly giros = Array.from({ length: 24 }, (_, i) => i * 7.5);
}
