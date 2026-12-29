import { Component, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { intervalo, Paginas } from '../andamento/modelos';

/** Uma tarefa de casa por extenso: unidade, páginas e instruções. */
@Component({
  selector: 'cca-texto-tarefa',
  imports: [TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
      @if (unidade() || paginas()) {
        <strong>
          @if (unidade()) {
            {{ t('tarefas.unidade_n', { n: unidade() }) }}
          }
          @if (unidade() && paginas()) {
            ·
          }
          @if (paginas(); as p) {
            {{ t(p.de === p.ate ? 'tarefas.pagina_n' : 'tarefas.paginas_n', { n: intervalo(p) }) }}
          }
        </strong>
      }
      @if (texto()) {
        <span class="texto">{{ texto() }}</span>
      }
    </ng-container>
  `,
  styles: `
    :host {
      display: grid;
      gap: 4px;
      min-width: 0;
    }
    .texto {
      white-space: pre-line;
      overflow-wrap: anywhere;
    }
  `,
})
export class TextoTarefa {
  readonly texto = input.required<string>();
  readonly unidade = input<number | null>(null);
  readonly paginas = input<Paginas | null>(null);
  protected readonly intervalo = intervalo;
}
