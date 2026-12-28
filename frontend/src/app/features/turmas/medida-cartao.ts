import { Component, input } from '@angular/core';

/** Rodapé do cartão da turma: um número, a barra dele e um detalhe. A cor vem do cartão. */
@Component({
  selector: 'cca-medida-cartao',
  template: `
    <p>
      <strong>{{ rotulo() }}</strong>
      @if (valor()) {
        <strong class="numero">{{ valor() }}</strong>
      }
    </p>
    @if (barra() !== null) {
      <span class="trilho" aria-hidden="true"><i [style.width.%]="barra()"></i></span>
    }
    <div class="detalhe suave"><ng-content /></div>
  `,
  styles: `
    :host {
      display: block;
      padding: 0 16px 16px;
    }
    p {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 12px;
      justify-content: space-between;
      margin: 0 0 8px;
    }
    .trilho {
      display: block;
      overflow: hidden;
      height: 8px;
      margin-bottom: 6px;
      border-radius: 4px;
      background: var(--linha);
    }
    .trilho i {
      display: block;
      height: 100%;
      border-radius: 4px;
      background: var(--tom);
    }
    .detalhe {
      display: flex;
      flex-wrap: wrap;
      gap: 6px 8px;
      align-items: center;
      min-height: 28px;
      font-size: 0.875rem;
    }
  `,
})
export class MedidaCartao {
  readonly rotulo = input.required<string>();
  readonly valor = input<string | null>(null);
  /** De 0 a 100; sem valor, não há barra. */
  readonly barra = input<number | null>(null);
}
