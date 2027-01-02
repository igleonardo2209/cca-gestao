import { Component, computed, input } from '@angular/core';
import { mdiForumOutline, mdiPalette, mdiStarOutline, mdiTrophyOutline } from '@mdi/js';
import { Icone } from '../../shared/icone';
import { OrigemDosPontos } from '../tv/modelos';

const APARENCIA: Record<OrigemDosPontos, [string, string]> = {
  PRESENCA: [mdiForumOutline, 'azul'],
  VENCEDOR: [mdiTrophyOutline, 'laranja'],
  THEMATIC: [mdiPalette, 'roxo'],
};

/** Cada forma de pontuar tem sempre o mesmo ícone e a mesma cor. */
@Component({
  selector: 'cca-selo-ponto',
  imports: [Icone],
  template: `<cca-icone [desenho]="aparencia()[0]" />`,
  host: { '[class]': 'aparencia()[1]' },
  styles: `
    :host {
      flex: none;
      display: grid;
      place-items: center;
      width: 44px;
      height: 44px;
      border-radius: 12px;
      background: var(--vermelho-selo);
      color: var(--vermelho);
    }
    :host(.azul) {
      background: var(--azul-selo);
      color: var(--azul);
    }
    :host(.laranja) {
      background: var(--laranja-selo);
      color: var(--laranja);
    }
    :host(.roxo) {
      background: var(--roxo-selo);
      color: var(--roxo);
    }
  `,
})
export class SeloPonto {
  readonly tipo = input.required<OrigemDosPontos | null>();
  protected readonly aparencia = computed(() => {
    const tipo = this.tipo();
    return tipo ? APARENCIA[tipo] : [mdiStarOutline, 'vermelho'];
  });
}
