import { Component } from '@angular/core';
import { AGUIA } from './aguia';
import { estrela } from './estrela';

/** Folha em milímetros, e onde passa a renda da moldura. */
const LARGURA = 297;
const ALTURA = 208;
const EIXO = 7;
/** Uma linha ondulada entre dois pontos, na horizontal ou na vertical. */
function onda(tamanho: number, fixo: number, vertical: boolean, fase: number, amplitude: number) {
  const inicio = EIXO;
  const comprimento = tamanho - 2 * EIXO;
  const voltas = Math.round(comprimento / 9);
  const passos = voltas * 10;
  return Array.from({ length: passos + 1 }, (_, i) => {
    const longe = inicio + (comprimento * i) / passos;
    const perto = fixo + amplitude * Math.sin((2 * Math.PI * voltas * i) / passos + fase);
    const [x, y] = vertical ? [perto, longe] : [longe, perto];
    return `${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`;
  }).join('');
}
const lados = (fase: number, amplitude: number) =>
  onda(LARGURA, EIXO, false, fase, amplitude) +
  onda(LARGURA, ALTURA - EIXO, false, fase, amplitude) +
  onda(ALTURA, EIXO, true, fase, amplitude) +
  onda(ALTURA, LARGURA - EIXO, true, fase, amplitude);

/**
 * Enfeites do certificado, atrás do texto: moldura de linhas trançadas, como a dos diplomas,
 * uma roseta em cada canto sem a faixa da escola, e a águia ao centro, em um círculo de estrelas.
 * Só cores cheias, sem degradê nem transparência (ver Canto).
 */
@Component({
  selector: 'cca-adornos',
  host: { 'aria-hidden': 'true' },
  template: `
    <svg class="fundo" viewBox="-200 -200 400 400" focusable="false">
      <circle r="196" />
      <circle r="164" />
      @for (e of estrelas; track e) {
        <polygon [attr.points]="e" />
      }
      <path [attr.d]="aguia" transform="translate(-139 -92) scale(0.29)" />
    </svg>
    <svg class="moldura" viewBox="0 0 297 208" focusable="false">
      <rect x="3.600" y="3.600" width="289.800" height="200.800" class="fora" />
      <rect x="10.300" y="10.300" width="276.400" height="187.400" class="dentro" />
      @for (o of ondas; track o.d) {
        <path [attr.d]="o.d" [style.stroke]="o.cor" />
      }
      @for (r of ['translate(282 15)', 'translate(15 193)']; track r) {
        <g [attr.transform]="r">
          <rect
            x="-10.700"
            y="-10.700"
            width="22"
            height="22"
            fill="#fff"
            [attr.transform]="$first ? 'scale(-1 1)' : 'scale(1 -1)'"
          />
          @for (g of giros; track g) {
            <ellipse rx="11" ry="4.600" [attr.transform]="'rotate(' + g + ')'" />
          }
          <circle r="5.600" fill="#fff" />
          <circle r="4.900" fill="#061a5c" />
          <polygon [attr.points]="centro" fill="#fff" />
        </g>
      }
    </svg>
  `,
  styles: `
    svg {
      position: absolute;
      display: block;
    }
    .fundo {
      top: 50%;
      left: 50%;
      width: 54cqw;
      translate: -50% -50%;
      fill: #eff2f9;
    }
    .fundo circle {
      fill: none;
      stroke: #eff2f9;
      stroke-width: 2;
    }
    .moldura {
      inset: 0;
      width: 100%;
      height: 100%;
      fill: none;
      stroke-width: 0.28;
    }
    .fora {
      stroke: #061a5c;
      stroke-width: 1.1;
    }
    .dentro {
      stroke: #c8141e;
      stroke-width: 0.45;
    }
    ellipse {
      stroke: #061a5c;
      stroke-width: 0.25;
    }
    /* No celular a folha é comprida, e a moldura fica só na borda simples. */
    @container (max-width: 560px) {
      .moldura {
        display: none;
      }
    }
  `,
})
export class Adornos {
  protected readonly aguia = AGUIA;
  protected readonly centro = estrela(0, 0.3, 3.4);
  protected readonly giros = Array.from({ length: 12 }, (_, i) => i * 15);
  protected readonly estrelas = Array.from({ length: 24 }, (_, i) => {
    const a = (Math.PI * 2 * i) / 24;
    return estrela(180 * Math.sin(a), 180 * Math.cos(a), 9);
  });
  protected readonly ondas = [
    ...[0, 1, 2, 3, 4, 5].map((i) => ({ d: lados((Math.PI * i) / 3, 2.4), cor: '#061a5c' })),
    ...[0, 1].map((i) => ({ d: lados(Math.PI * (i + 0.5), 1.1), cor: '#c8141e' })),
  ];
}
