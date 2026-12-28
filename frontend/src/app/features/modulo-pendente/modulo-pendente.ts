import { Component, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { ItemMenu } from '../../config/menu';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Icone } from '../../shared/icone';

/** Diz com clareza que o módulo ainda não existe, em vez de mostrar uma tela de enfeite. */
@Component({
  imports: [CabecalhoPagina, Icone, MatButtonModule, RouterLink, TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
      <cca-cabecalho-pagina [titulo]="t('modulos.' + modulo().id)" />
      <section class="cartao">
        <cca-icone [desenho]="modulo().icone" />
        <div class="pilha">
          <h2>{{ t('pendente.titulo', { fase: modulo().fase }) }}</h2>
          <p>{{ t('pendente.' + modulo().id) }}</p>
          <div>
            <a mat-stroked-button routerLink="/">{{ t('acoes.ir_inicio') }}</a>
          </div>
        </div>
      </section>
    </ng-container>
  `,
  styles: `
    section {
      display: flex;
      gap: 20px;
    }
    .pilha {
      gap: 12px;
      max-width: 65ch;
    }
    cca-icone {
      width: 2.25rem;
      height: 2.25rem;
      color: var(--primaria);
    }
  `,
})
export class ModuloPendente {
  readonly modulo = input.required<ItemMenu>();
}
