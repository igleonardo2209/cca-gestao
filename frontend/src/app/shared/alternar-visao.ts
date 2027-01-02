import { Component, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';

export type Visao = 'cartoes' | 'lista';
/** Cartões é o padrão; só a lista aparece no endereço. */
export const lerVisao = (v: string | undefined): Visao => (v === 'lista' ? 'lista' : 'cartoes');

/** Cartões ou lista. A escolha fica no endereço, para continuar igual ao voltar de uma turma. */
@Component({
  selector: 'cca-alternar-visao',
  imports: [TranslocoDirective],
  template: `
    <div class="visoes" role="group" *transloco="let t" [attr.aria-label]="t('turmas.visao')">
      @for (v of visoes; track v) {
        <button type="button" [attr.aria-pressed]="v === visao()" (click)="ver(v)">
          {{ t('turmas.visao_' + v) }}
        </button>
      }
    </div>
  `,
})
export class AlternarVisao {
  private readonly router = inject(Router);
  readonly visao = input.required<Visao>();
  protected readonly visoes: Visao[] = ['cartoes', 'lista'];

  protected ver(v: Visao): void {
    void this.router.navigate([], {
      queryParams: { visao: v === 'cartoes' ? null : v },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
}
