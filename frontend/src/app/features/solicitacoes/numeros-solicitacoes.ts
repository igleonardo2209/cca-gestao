import { Component, computed, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { CONTADAS, NumerosSituacao, SituacaoContada } from '../../shared/numeros-situacao';
import { Solicitacao } from './modelos';

/** Quantas estão pendentes, em andamento e realizadas. */
@Component({
  selector: 'cca-numeros-solicitacoes',
  imports: [NumerosSituacao, TranslocoDirective],
  template: `
    <cca-numeros-situacao
      *transloco="let t"
      rota="/solicitacoes"
      [escolhida]="escolhida()"
      [numeros]="numeros(t)"
    />
  `,
})
export class NumerosSolicitacoes {
  readonly itens = input.required<Solicitacao[]>();
  readonly escolhida = input<SituacaoContada | null>(null);
  private readonly totais = computed(() =>
    CONTADAS.map((situacao) => ({
      situacao,
      total: this.itens().filter((s) => s.situacao === situacao).length,
    })),
  );
  protected readonly numeros = (t: (chave: string) => string) =>
    this.totais().map((n) => ({ ...n, rotulo: t(`solicitacoes.total_${n.situacao}`) }));
}
