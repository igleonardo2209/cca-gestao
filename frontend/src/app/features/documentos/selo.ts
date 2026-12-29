import { Component } from '@angular/core';
import { AGUIA } from './aguia';

const ponto = (raio: number, i: number, n: number) => {
  const a = (Math.PI * 2 * i) / n;
  return `${(80 + raio * Math.sin(a)).toFixed(2)} ${(80 - raio * Math.cos(a)).toFixed(2)}`;
};
const PONTAS = 40;
const estrela = (x: number, y: number, r: number) =>
  Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI * i) / 5;
    const raio = i % 2 ? r * 0.4 : r;
    return `${(x + raio * Math.sin(a)).toFixed(2)},${(y - raio * Math.cos(a)).toFixed(2)}`;
  }).join(' ');

/** Selo dourado do certificado, com a águia da escola e as fitas. Só cores cheias (ver Canto). */
@Component({
  selector: 'cca-selo',
  host: { 'aria-hidden': 'true' },
  template: `
    <svg viewBox="0 0 160 208" focusable="false">
      <path d="M50 122L28 200L49 190L62 207L84 130Z" fill="#a80f18" />
      <path d="M110 122L132 200L111 190L98 207L76 130Z" fill="#c8141e" />
      <path [attr.d]="borda" fill="#c99a2e" />
      <circle cx="80" cy="80" r="69" fill="#f3dc94" />
      <circle cx="80" cy="80" r="66.5" fill="#dcb24a" />
      <circle cx="80" cy="80" r="50" fill="#fff6d8" />
      <circle cx="80" cy="80" r="47.5" fill="#061a5c" />
      <circle cx="80" cy="80" r="43.5" fill="none" stroke="#dcb24a" stroke-width="1" />
      <defs>
        <path id="selo-cima" d="M26.5 80A53.5 53.5 0 0 1 133.5 80" />
        <path id="selo-baixo" d="M18.8 80A61.2 61.2 0 0 0 141.2 80" />
      </defs>
      <text>
        <textPath href="#selo-cima" startOffset="50%" text-anchor="middle">ENGLISH SCHOOL</textPath>
      </text>
      <text>
        <textPath href="#selo-baixo" startOffset="50%" text-anchor="middle">CCA</textPath>
      </text>
      <polygon [attr.points]="ladoA" fill="#061a5c" />
      <polygon [attr.points]="ladoB" fill="#061a5c" />
      <path [attr.d]="aguia" fill="#fff" transform="translate(45 62) scale(0.073)" />
      @for (e of estrelas; track e) {
        <polygon [attr.points]="e" fill="#f3dc94" />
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
        800 11.5px 'Playfair Display',
        serif;
      letter-spacing: 0.09em;
      fill: #061a5c;
    }
  `,
})
export class Selo {
  protected readonly aguia = AGUIA;
  protected readonly borda =
    Array.from(
      { length: PONTAS * 2 },
      (_, i) => (i ? 'L' : 'M') + ponto(i % 2 ? 72 : 79, i, PONTAS * 2),
    ).join('') + 'Z';
  protected readonly ladoA = estrela(21.5, 87, 4);
  protected readonly ladoB = estrela(138.5, 87, 4);
  protected readonly estrelas = [estrela(80, 49, 5), estrela(65, 53, 3.6), estrela(95, 53, 3.6)];
}
