import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { SessaoService } from '../../core/sessao.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { RELATORIOS } from './modelos';

@Component({
  imports: [CabecalhoPagina, RouterLink, TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
      <cca-cabecalho-pagina
        [titulo]="t('modulos.relatorios')"
        [descricao]="t('relatorios.descricao')"
      />
      @for (g of grupos; track g.id) {
        <section class="cartao pilha">
          <h2>{{ t('modulos.' + g.id) }}</h2>
          <ul>
            @for (r of g.itens; track r.id) {
              <li>
                <a [routerLink]="r.id">
                  <strong>{{ t('relatorios.' + r.id) }}</strong>
                  <span class="suave">{{ t('relatorios.' + r.id + '_ajuda') }}</span>
                </a>
              </li>
            }
          </ul>
        </section>
      }
    </ng-container>
  `,
  styles: `
    ul {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr));
      gap: 12px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    a {
      display: grid;
      gap: 4px;
      align-content: start;
      height: 100%;
      box-sizing: border-box;
      padding: 14px 16px;
      border: 1px solid var(--linha);
      border-radius: 12px;
      color: var(--texto);
      text-decoration: none;
    }
    a:hover {
      border-color: var(--primaria);
      background: var(--realce);
    }
  `,
})
export class Relatorios {
  private readonly sessao = inject(SessaoService);
  protected readonly grupos = [...new Set(RELATORIOS.map((r) => r.grupo))]
    .map((id) => ({
      id,
      itens: RELATORIOS.filter((r) => r.grupo === id && r.exige.every((p) => this.sessao.pode(p))),
    }))
    .filter((g) => g.itens.length);
}
