import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { Etiqueta } from '../../shared/etiqueta';
import { Aniversariante } from './modelos';

@Component({
  selector: 'cca-lista-aniversariantes',
  imports: [Etiqueta, RouterLink, TranslocoDirective],
  template: `
    <ul class="linhas" *transloco="let t">
      @for (p of pessoas(); track p.tipo + p.id) {
        <li>
          <a [routerLink]="['/' + p.tipo, p.id]">
            <span class="dia" [class.hoje]="p.hoje">{{ p.dia }}</span>
            <span class="texto">
              <strong>{{ p.nome }}</strong>
              <span class="suave"
                >{{ t('aniversarios.' + p.tipo)
                }}{{ p.grupos.length ? ' · ' + p.grupos.join(', ') : '' }}</span
              >
            </span>
            @if (p.hoje) {
              <cca-etiqueta tom="sucesso">{{ t('frequencia.hoje') }}</cca-etiqueta>
            }
          </a>
        </li>
      }
    </ul>
  `,
  styles: `
    .dia {
      display: grid;
      place-items: center;
      flex: none;
      width: 44px;
      height: 44px;
      border-radius: 12px;
      background: var(--realce);
      font-size: 1.125rem;
      font-weight: 700;
    }
    .hoje {
      background: var(--primaria);
      color: var(--sobre-primaria);
    }
    .texto .suave {
      display: block;
    }
  `,
})
export class ListaAniversariantes {
  readonly pessoas = input.required<Aniversariante[]>();
}
