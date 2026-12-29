import { Component, computed, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { ValorNaProva } from './modelos';

export interface LinhaPrevia {
  nome: string;
  pontos: number | null;
  minimo: number | null;
  /** O professor define os pontos em cada turma. */
  livre: boolean;
  /** Quando cada prova tem os próprios valores. */
  porProva: ValorNaProva[] | null;
}

/** Mostra as lacunas do boletim do livro: uma coluna por prova, uma linha por critério. */
@Component({
  selector: 'cca-previa-boletim',
  imports: [TranslocoDirective],
  template: `
    <div
      class="rolagem"
      tabindex="0"
      role="region"
      *transloco="let t"
      [attr.aria-label]="t('livros.boletim')"
    >
      <table>
        <thead>
          <tr>
            <th scope="col">{{ t('livros.criterio') }}</th>
            @for (c of colunas(); track c) {
              <th scope="col" class="lacuna">
                <small>{{ t('livros.unidade_curta') }}</small> {{ c }}
              </th>
            }
          </tr>
        </thead>
        <tbody>
          @for (l of linhas(); track $index) {
            <tr>
              <th scope="row">
                {{ l.nome }}
                @if (!l.porProva) {
                  <small>{{
                    t(l.minimo ? 'livros.vale_minimo' : 'livros.vale', {
                      pontos: l.pontos ?? 0,
                      minimo: l.minimo,
                    })
                  }}</small>
                }
              </th>
              @for (c of colunas(); track c; let i = $index) {
                <td class="lacuna">
                  @if (l.porProva?.[i]; as v) {
                    <span class="suave">{{
                      l.livre ? t('livros.livre_curto') : (v.pontos ?? '–')
                    }}</span>
                    @if (v.minimo) {
                      <small>{{ t('livros.minimo_curto', { minimo: v.minimo }) }}</small>
                    }
                  }
                </td>
              }
            </tr>
          }
          <tr class="total">
            <th scope="row">
              {{ t('livros.total_lacuna') }}
              <small>{{
                t('livros.vale_minimo', { pontos: totais() ? 100 : total(), minimo: media() })
              }}</small>
            </th>
            @for (c of colunas(); track c; let i = $index) {
              <td class="lacuna">{{ totais() ? (temLivre() ? 100 : totais()![i]) : '' }}</td>
            }
          </tr>
        </tbody>
      </table>
    </div>
  `,
  styles: `
    .rolagem {
      overflow-x: auto;
      border: 1px solid var(--linha);
      border-radius: 8px;
    }
    table {
      border-collapse: collapse;
      width: 100%;
      font-size: 0.875rem;
    }
    th,
    td {
      border-bottom: 1px solid var(--linha);
      border-right: 1px solid var(--linha);
      padding: 8px 12px;
    }
    tr > :last-child {
      border-right: 0;
    }
    tbody tr:last-child > * {
      border-bottom: 0;
    }
    th {
      text-align: left;
      font-weight: 600;
      min-width: 150px;
    }
    th:first-child {
      position: sticky;
      left: 0;
      background: var(--superficie);
    }
    thead th,
    .total > *,
    thead th:first-child,
    .total th:first-child {
      background: var(--realce);
    }
    small {
      font-weight: 400;
      color: var(--suave);
    }
    tbody small {
      display: block;
    }
    .lacuna {
      min-width: 68px;
      text-align: center;
      font-variant-numeric: tabular-nums;
    }
    .lacuna small {
      display: block;
    }
  `,
})
export class PreviaBoletim {
  protected readonly temLivre = computed(() => this.linhas().some((l) => l.livre));
  readonly colunas = input.required<string[]>();
  readonly linhas = input.required<LinhaPrevia[]>();
  readonly total = input.required<number>();
  readonly media = input.required<number>();
  /** Soma de cada prova, quando cada uma tem os próprios valores. */
  readonly totais = input<number[] | null>(null);
}
