import { Component, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { NumerosSituacao, SituacaoContada } from '../../shared/numeros-situacao';
import { ResumoDasFalhas } from './modelos';

/** Incidentes, em andamento e resolvidos, no dashboard e na página. */
@Component({
  selector: 'cca-numeros-falhas',
  imports: [NumerosSituacao, TranslocoDirective],
  template: `
    <cca-numeros-situacao
      *transloco="let t"
      rota="/falhas"
      [escolhida]="escolhida()"
      [numeros]="numeros(t)"
    />
  `,
})
export class NumerosFalhas {
  readonly resumo = input.required<ResumoDasFalhas>();
  readonly escolhida = input<SituacaoContada | null>(null);
  protected numeros(t: (chave: string) => string) {
    const r = this.resumo();
    return [
      { situacao: 'ABERTA' as const, total: r.incidentes, rotulo: t('falhas.total_ABERTA') },
      { situacao: 'ANDAMENTO' as const, total: r.emAndamento, rotulo: t('falhas.total_ANDAMENTO') },
      { situacao: 'CONCLUIDA' as const, total: r.resolvidos, rotulo: t('falhas.total_CONCLUIDA') },
    ];
  }
}
