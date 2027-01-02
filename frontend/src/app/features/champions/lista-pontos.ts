import { Component, computed, inject, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { PreferenciasService } from '../../core/preferencias.service';
import { PontoNoHistorico } from '../tv/modelos';
import { CartaoPonto } from './cartao-ponto';

interface GrupoDoDia {
  chave: string;
  data: string;
  semana: boolean;
  itens: PontoNoHistorico[];
}

/** Pontos do CCA Champions, agrupados por dia. */
@Component({
  selector: 'cca-lista-pontos',
  imports: [CartaoPonto, TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
      @for (g of grupos(); track g.chave) {
        <section class="dia" [attr.aria-labelledby]="'dia-' + $index">
          <h3 [id]="'dia-' + $index">
            {{
              g.semana
                ? t('champions.semana_de', { data: porExtenso(g.data, false) })
                : porExtenso(g.data)
            }}
          </h3>
          <ul>
            @for (x of g.itens; track $index) {
              <li><cca-cartao-ponto [ponto]="x" [comTurma]="comTurma()" /></li>
            }
          </ul>
        </section>
      }
    </ng-container>
  `,
  styles: `
    :host {
      display: grid;
      gap: 20px;
    }
    .dia h3 {
      display: flex;
      align-items: center;
      gap: 16px;
      margin: 0 0 8px;
    }
    .dia h3::after {
      content: '';
      flex: 1;
      height: 1px;
      background: var(--linha);
    }
    .dia ul {
      display: grid;
      gap: 8px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
  `,
})
export class ListaPontos {
  private readonly preferencias = inject(PreferenciasService).atual;
  readonly itens = input.required<PontoNoHistorico[]>();
  readonly comTurma = input(true);

  /** O lançado à mão só tem a semana: não se mistura com o que tem dia certo. */
  protected readonly grupos = computed(() => {
    const grupos = new Map<string, GrupoDoDia>();
    for (const x of this.itens()) {
      const semana = x.origem === 'A_MAO';
      const chave = `${x.data} ${semana}`;
      const g = grupos.get(chave) ?? { chave, data: x.data, semana, itens: [] };
      g.itens.push(x);
      grupos.set(chave, g);
    }
    return [...grupos.values()];
  });

  protected porExtenso(data: string, comDia = true): string {
    const texto = new Date(`${data}T12:00:00Z`).toLocaleDateString(this.preferencias().idioma, {
      ...(comDia && { weekday: 'long' }),
      ...{ day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' },
    });
    return texto[0].toUpperCase() + texto.slice(1);
  }
}
