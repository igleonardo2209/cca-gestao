import { Component, computed, input } from '@angular/core';
import { linhas } from './texto-contrato';

/** O texto do contrato com títulos, negrito e fundo cinza, na mesma forma do documento da escola. */
@Component({
  selector: 'cca-texto-contrato',
  template: `
    @for (l of partes(); track $index) {
      @if (l.tipo === 'titulo') {
        <h3>
          @for (p of l.partes; track $index) {
            {{ p.texto }}
          }
        </h3>
      } @else {
        <p [class.destaque]="l.destaque">
          @for (p of l.partes; track $index) {
            @if (p.forte) {
              <strong>{{ p.texto }}</strong>
            } @else {
              <span>{{ p.texto }}</span>
            }
          }
        </p>
      }
    }
  `,
  styles: `
    :host {
      display: block;
    }
    h3 {
      display: flex;
      gap: 0.5em;
      align-items: baseline;
      margin: 0.85em 0 0.2em;
      font-size: 1.06em;
      font-weight: 700;
      color: #061a5c;
      break-after: avoid;
    }
    /* O marcador do documento da escola, em vermelho. É uma forma, e não um texto. */
    h3::before {
      content: '';
      flex: none;
      width: 0.5em;
      height: 0.5em;
      border-radius: 0.1em;
      background: #c8141e;
    }
    h3:first-child {
      margin-top: 0;
    }
    p {
      margin: 0;
      padding: 0.1em 0 0.1em 1em;
      text-align: justify;
      break-inside: avoid;
      /* Os espaços antes e depois do negrito fazem parte do texto. */
      white-space-collapse: preserve;
    }
    .destaque {
      background: #e6eaf5;
      box-shadow: inset 0.25em 0 0 #061a5c;
      padding-right: 0.5em;
    }
    @media print {
      h3 {
        margin-top: 0.55em;
        margin-bottom: 0.1em;
      }
      p {
        padding-block: 0.03em;
      }
    }
  `,
})
export class TextoContrato {
  readonly texto = input.required<string>();
  protected readonly partes = computed(() => linhas(this.texto()));
}
