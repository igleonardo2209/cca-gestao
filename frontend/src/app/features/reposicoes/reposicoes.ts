import { Component, computed, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { ListaReposicoes } from './lista-reposicoes';

@Component({
  imports: [CabecalhoPagina, ListaReposicoes, MatButtonModule, RouterLink, TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
      <cca-cabecalho-pagina
        [titulo]="t('reposicoes.titulo')"
        [descricao]="t('reposicoes.descricao')"
      >
        @if (alunoId()) {
          <a mat-stroked-button routerLink="/frequencia/reposicoes">{{ t('reposicoes.todos') }}</a>
        }
        <a mat-stroked-button routerLink="/frequencia">{{ t('reposicoes.voltar') }}</a>
      </cca-cabecalho-pagina>
      <cca-lista-reposicoes [alunoId]="alunoId()" />
    </ng-container>
  `,
})
export class Reposicoes {
  /** Vem do endereço, quando a pessoa chega pela ficha ou pela chamada. */
  readonly aluno = input<string>();
  protected readonly alunoId = computed(() => Number(this.aluno()) || null);
}
