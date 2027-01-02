import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, contentChild, input, TemplateRef } from '@angular/core';

/** Faixa que corre sem parar. A lista se repete para o começo emendar no fim. */
@Component({
  selector: 'cca-letreiro',
  imports: [NgTemplateOutlet],
  host: { '[attr.tabindex]': 'parado ? 0 : null' },
  template: `
    <div class="corre" [style.animation-duration.s]="itens().length * vezes() * segundos()">
      @for (volta of voltas(); track volta) {
        @for (x of itens(); track $index) {
          <div class="item" [attr.aria-hidden]="volta ? 'true' : null">
            <ng-container *ngTemplateOutlet="modelo(); context: { $implicit: x }" />
          </div>
        }
      }
    </div>
  `,
  styles: `
    :host {
      flex: 1;
      min-width: 0;
      overflow: hidden;
      display: flex;
      align-items: center;
    }
    .corre {
      display: flex;
      width: max-content;
      animation: corre linear infinite;
      animation-play-state: var(--letreiro, running);
    }
    @keyframes corre {
      to {
        transform: translateX(-50%);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      :host {
        overflow-x: auto;
      }
      .corre {
        animation: none;
      }
      .item[aria-hidden] {
        display: none;
      }
    }
  `,
})
export class Letreiro<T> {
  readonly itens = input.required<T[]>();
  /** Quanto cada item leva para passar. */
  readonly segundos = input(3);
  /** Poucos itens se repetem mais, para a faixa nunca ficar com um buraco. */
  readonly minimo = input(10);
  /** Sem movimento, a faixa vira uma lista que rola, também pelo teclado. */
  protected readonly parado = matchMedia('(prefers-reduced-motion: reduce)').matches;
  protected readonly modelo = contentChild.required<TemplateRef<{ $implicit: T }>>(TemplateRef);
  protected readonly vezes = computed(() =>
    Math.max(1, Math.ceil(this.minimo() / Math.max(1, this.itens().length))),
  );
  protected readonly voltas = computed(() => Array.from({ length: this.vezes() * 2 }, (_, i) => i));
}
