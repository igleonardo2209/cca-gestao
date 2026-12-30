import { Component, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { hojeIso } from '../../shared/formatos';
import { TurmaResumo } from '../turmas/modelos';
import { CartaoAula } from './cartao-aula';
import { LinhaDeAulas } from './organizar';

/**
 * Dias nas colunas; horas ou professores nas linhas. As aulas do mesmo lugar ficam uma embaixo da
 * outra, e a linha cresce. Em tela estreita, cada linha vira um bloco com os dias que têm aula.
 */
@Component({
  selector: 'cca-tabela-aulas',
  imports: [CartaoAula, TranslocoDirective],
  template: `
    <table *transloco="let t">
      <caption class="so-leitor">
        {{
          t('horarios.' + por())
        }}
      </caption>
      <thead>
        <tr>
          <th scope="col">
            {{ t(por() === 'professores' ? 'turmas.professor' : 'turmas.horario') }}
          </th>
          @for (d of dias(); track d) {
            <th scope="col" [class.hoje]="d === hoje">{{ t('dias.' + d) }}</th>
          }
        </tr>
      </thead>
      <tbody>
        @for (l of linhas(); track l.id) {
          <tr>
            <th scope="row">
              <span>{{ l.id }}</span>
            </th>
            @for (aulas of l.dias; track $index; let i = $index) {
              <td [class.vazia]="!aulas.length">
                <span class="dia" aria-hidden="true">{{ t('dias.' + dias()[i]) }}</span>
                @for (a of aulas; track a.item.id + a.inicio) {
                  <cca-cartao-aula
                    [aula]="a"
                    [outroIdioma]="a.item.idioma !== idioma()"
                    [comProfessor]="por() !== 'professores'"
                  />
                }
              </td>
            }
          </tr>
        }
      </tbody>
    </table>
  `,
  styles: `
    table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
    }
    th {
      text-align: left;
      font-size: 0.875rem;
      overflow-wrap: anywhere;
    }
    cca-cartao-aula {
      display: block;
    }
    @media (min-width: 1200px) {
      thead th {
        position: sticky;
        top: -20px; /* o espaço no alto da página */
        z-index: 1;
        padding: 12px 6px;
        border-bottom: 2px solid var(--linha);
        background: var(--superficie);
      }
      thead th:first-child {
        width: 6.5rem;
      }
      .hoje {
        border-bottom-color: var(--marca);
        color: var(--marca);
      }
      tbody tr {
        border-bottom: 1px solid var(--linha);
      }
      tbody th {
        padding: 12px 6px;
        vertical-align: top;
        font-size: 1rem;
      }
      /* Em linha alta, a hora ou o professor acompanha a rolagem. */
      tbody th span {
        position: sticky;
        top: 40px;
        display: block;
      }
      td {
        padding: 8px 4px;
        border-left: 1px solid var(--linha);
        vertical-align: top;
      }
      cca-cartao-aula + cca-cartao-aula {
        margin-top: 6px;
      }
      .dia {
        display: none;
      }
    }
    @media (max-width: 1199px) {
      thead,
      .vazia {
        display: none;
      }
      table,
      tbody,
      tr,
      tbody th {
        display: block;
      }
      tr + tr {
        margin-top: 24px;
      }
      tbody th {
        padding-bottom: 4px;
        border-bottom: 2px solid var(--linha);
        font-size: 1.125rem;
      }
      td:not(.vazia) {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(100%, 220px), 1fr));
        gap: 8px;
        padding: 12px 0 0;
      }
      .dia {
        grid-column: 1 / -1;
        color: var(--suave);
        font-size: 0.875rem;
        font-weight: 600;
      }
    }
  `,
})
export class TabelaAulas {
  readonly por = input.required<'semana' | 'professores'>();
  readonly dias = input.required<number[]>();
  readonly linhas = input.required<LinhaDeAulas<TurmaResumo>[]>();
  /** O primeiro idioma fica em azul; os outros, em vermelho. */
  readonly idioma = input.required<string>();
  protected readonly hoje = new Date(`${hojeIso()}T12:00:00`).getDay();
}
