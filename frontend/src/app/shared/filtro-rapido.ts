import { Component, input, output } from '@angular/core';

export interface OpcaoFiltro {
  id: string;
  rotulo: string;
  /** Quantos há; sem número quando não informado. */
  n?: number;
}

/** Botões de filtro à vista, um escolhido por vez. */
@Component({
  selector: 'cca-filtro-rapido',
  template: `
    <div role="group" [attr.aria-label]="rotulo()">
      @for (o of opcoes(); track o.id) {
        <button type="button" [attr.aria-pressed]="o.id === ativo()" (click)="escolher.emit(o.id)">
          {{ o.rotulo }}
          @if (o.n !== undefined) {
            <b>{{ o.n }}</b>
          }
        </button>
      }
    </div>
  `,
  styles: `
    div {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    button {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-height: 44px;
      padding: 6px 14px;
      border: 1px solid var(--contorno);
      border-radius: 22px;
      background: var(--superficie);
      color: var(--texto);
      font: inherit;
      font-size: 0.9375rem;
      cursor: pointer;
    }
    button:hover {
      border-color: var(--primaria);
      background: var(--realce);
    }
    button[aria-pressed='true'] {
      border-color: var(--primaria);
      background: var(--primaria);
      color: var(--sobre-primaria);
      font-weight: 600;
    }
    b {
      font-variant-numeric: tabular-nums;
    }
  `,
})
export class FiltroRapido {
  readonly rotulo = input.required<string>();
  readonly opcoes = input.required<OpcaoFiltro[]>();
  readonly ativo = input.required<string>();
  readonly escolher = output<string>();
}
