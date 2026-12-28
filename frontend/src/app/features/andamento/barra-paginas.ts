import { Component, inject, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { PreferenciasService } from '../../core/preferencias.service';
import { Etiqueta } from '../../shared/etiqueta';
import { Andamento } from './modelos';

/** Quanto do livro foi feito e se a turma está na meta. */
@Component({
  selector: 'cca-barra-paginas',
  imports: [Etiqueta, TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
      @let a = andamento();
      <span class="linha">
        @if (a.total) {
          <span
            ><strong>{{ inteiro(a.percentual!) }}%</strong> ·
            {{ t('andamento.de_total', { n: a.feitas, total: a.total }) }},
            {{ a.faltam ? t('andamento.faltam', { n: a.faltam }) : t('andamento.concluido') }}</span
          >
        } @else {
          <span>{{ t('andamento.so_feitas', { n: a.feitas }) }}</span>
        }
        @if (a.ritmo) {
          <cca-etiqueta [tom]="a.ritmo === 'NA_META' ? 'sucesso' : 'aviso'">{{
            t('andamento.' + a.ritmo)
          }}</cca-etiqueta>
        }
      </span>
      @if (a.total) {
        <span class="trilho" aria-hidden="true"><i [style.width.%]="a.percentual"></i></span>
      } @else {
        <span class="suave">{{ t('andamento.sem_total') }}</span>
      }
      <span class="suave">
        @if (a.media === null) {
          {{ t('andamento.nenhuma') }}
        } @else if (a.meta) {
          {{ t('andamento.ritmo', { media: decimal(a.media), meta: a.meta }) }}
        } @else {
          {{ t('andamento.so_media', { media: decimal(a.media) }) }} · {{ t('andamento.sem_meta') }}
        }
      </span>
    </ng-container>
  `,
  styles: `
    :host {
      display: grid;
      gap: 6px;
    }
    .linha {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 12px;
      align-items: center;
      justify-content: space-between;
    }
    .trilho {
      display: block;
      overflow: hidden;
      height: 10px;
      border-radius: 5px;
      background: var(--linha);
    }
    .trilho i {
      display: block;
      height: 100%;
      border-radius: 5px;
      background: var(--primaria);
    }
  `,
})
export class BarraPaginas {
  readonly andamento = input.required<Andamento>();
  private readonly preferencias = inject(PreferenciasService).atual;

  /** Só mostra 100% quando acabou mesmo. */
  protected readonly inteiro = (p: number) => Math.floor(p);
  protected decimal(n: number): string {
    return n.toLocaleString(this.preferencias().idioma, { maximumFractionDigits: 1 });
  }
}
