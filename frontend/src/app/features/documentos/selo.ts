import { Component } from '@angular/core';
import { AGUIA } from './aguia';
import { estrela } from './estrela';

const PONTAS = 24;
/** Folhas de um ramo de louro, de baixo para cima, pelo lado direito do selo. */
const FOLHAS = Array.from({ length: 9 }, (_, i) => 148 - i * 14.5).flatMap((g) => [
  `rotate(${g} 80 80) translate(80 -20) rotate(-38)`,
  `rotate(${g} 80 80) translate(80 -20) rotate(-142)`,
]);

/** Selo do certificado, com a águia da escola, as fitas e os louros. Só cores cheias (ver Canto). */
@Component({
  selector: 'cca-selo',
  host: { 'aria-hidden': 'true' },
  template: `
    <svg viewBox="-42 -32 244 240" focusable="false">
      @for (lado of ['', 'matrix(-1 0 0 1 160 0)']; track lado) {
        <g [attr.transform]="lado || null">
          <path class="ramo" d="M133 164.800A100 100 0 0 0 150 8.600" />
          @for (f of folhas; track f) {
            <path class="folha" d="M0 0C5 -5 13 -5 19 0C13 5 5 5 0 0Z" [attr.transform]="f" />
          }
        </g>
      }
      <path d="M50 122L30 198L50 189L63 205L84 130Z" fill="#061a5c" />
      <path d="M110 122L130 198L110 189L97 205L76 130Z" fill="#c8141e" />
      @for (g of petalas; track g) {
        <circle cx="80" cy="8" r="9.600" fill="#061a5c" [attr.transform]="g" />
      }
      <circle cx="80" cy="80" r="73" fill="#061a5c" />
      <circle cx="80" cy="80" r="69.500" fill="#fff" />
      <circle cx="80" cy="80" r="67.500" fill="#c8141e" />
      <circle cx="80" cy="80" r="49.500" fill="#fff" />
      <circle cx="80" cy="80" r="47" fill="#061a5c" />
      <defs>
        <path id="selo-cima" d="M25.500 80A54.500 54.500 0 0 1 134.500 80" />
        <path id="selo-baixo" d="M17.500 80A62.500 62.500 0 0 0 142.500 80" />
      </defs>
      <text>
        <textPath href="#selo-cima" startOffset="50%" text-anchor="middle">ENGLISH SCHOOL</textPath>
      </text>
      <text>
        <textPath href="#selo-baixo" startOffset="50%" text-anchor="middle">CCA</textPath>
      </text>
      <path [attr.d]="aguia" fill="#fff" transform="translate(42.500 60) scale(0.078)" />
      @for (e of estrelas; track e) {
        <polygon [attr.points]="e" fill="#fff" />
      }
    </svg>
  `,
  styles: `
    svg {
      display: block;
      width: 100%;
      height: auto;
    }
    text {
      font:
        800 12px 'Playfair Display',
        serif;
      letter-spacing: 0.09em;
      fill: #fff;
    }
    .folha {
      fill: #061a5c;
    }
    .ramo {
      fill: none;
      stroke: #061a5c;
      stroke-width: 1.6;
    }
  `,
})
export class Selo {
  protected readonly aguia = AGUIA;
  protected readonly folhas = FOLHAS;
  protected readonly petalas = Array.from(
    { length: PONTAS },
    (_, i) => `rotate(${(360 / PONTAS) * i} 80 80)`,
  );
  protected readonly estrelas = [
    estrela(80, 48, 5),
    estrela(65, 52, 3.6),
    estrela(95, 52, 3.6),
    estrela(23, 92, 4),
    estrela(137, 92, 4),
  ];
}
