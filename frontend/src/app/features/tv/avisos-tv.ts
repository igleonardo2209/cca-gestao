import { Component, computed, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { mdiBullhorn } from '@mdi/js';
import { somarDias } from '../../shared/formatos';
import { Icone } from '../../shared/icone';
import { LetraQueCabe } from './letra-que-cabe';
import { TelaTv } from './modelos';

/** A maior letra com um, dois ou três avisos na tela. */
const MAIOR = [6.4, 4.6, 3.6];

/** Até três por tela. A letra é a maior que couber: aviso curto fica bem grande. */
@Component({
  selector: 'cca-avisos-tv',
  imports: [Icone, LetraQueCabe, TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
      <div class="marca" aria-hidden="true">
        <span class="disco"><cca-icone [desenho]="icone" /></span>
        <strong>{{ t('tv.fique_por_dentro') }}</strong>
      </div>
      <div class="lista" [ccaLetra]="maior()" menor="1.5" [itens]="itens()" [cabe]="cabe">
        @for (a of itens(); track a.id) {
          <article [style.animation-delay.ms]="150 + $index * 180">
            @if (a.novo) {
              <span class="novo">{{ t('tv.novo') }}</span>
            }
            <p>{{ a.texto }}</p>
          </article>
        }
      </div>
    </ng-container>
  `,
  styleUrl: './avisos-tv.scss',
})
export class AvisosTv {
  readonly avisos = input.required<TelaTv['avisos']>();
  readonly hoje = input.required<string>();
  protected readonly icone = mdiBullhorn;
  protected readonly maior = computed(() => MAIOR[this.avisos().length - 1]);
  /** Novo no dia em que começa e no seguinte. */
  protected readonly itens = computed(() => {
    const ontem = somarDias(this.hoje(), -1);
    return this.avisos().map((a) => ({ ...a, novo: a.inicio >= ontem }));
  });
  protected readonly cabe = (lista: HTMLElement): boolean => {
    const { paddingTop, paddingBottom } = getComputedStyle(lista);
    const livre = lista.clientHeight - parseFloat(paddingTop) - parseFloat(paddingBottom);
    const usado = [...lista.children].reduce((s, a) => s + (a as HTMLElement).offsetHeight, 0);
    return usado <= livre + 1;
  };
}
