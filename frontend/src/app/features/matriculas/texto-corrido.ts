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
      display: list-item;
      list-style: disc inside;
      margin: 0.7em 0 0.1em;
      font-size: 1em;
      font-weight: 700;
      break-after: avoid;
    }
    h3:first-child {
      margin-top: 0;
    }
    p {
      margin: 0;
      padding: 0.05em 0.3em;
      text-align: justify;
      break-inside: avoid;
      /* Os espaços antes e depois do negrito fazem parte do texto. */
      white-space-collapse: preserve;
    }
    .destaque {
      background: #d9d9d9;
    }
  `,
})
export class TextoContrato {
  readonly texto = input.required<string>();
  protected readonly partes = computed(() => linhas(this.texto()));
}
