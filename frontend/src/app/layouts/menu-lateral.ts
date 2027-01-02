import { Component, inject, input, output } from '@angular/core';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { mdiFrequentlyAskedQuestions, mdiHelpCircleOutline } from '@mdi/js';
import { SessaoService } from '../core/sessao.service';
import { TutorialService } from '../features/tutorial/tutorial';
import { Icone } from '../shared/icone';

@Component({
  selector: 'cca-menu-lateral',
  host: { '[class.estreito]': 'recolhido()' },
  imports: [Icone, MatTooltipModule, RouterLink, RouterLinkActive, TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
      <a class="marca" routerLink="/" [attr.aria-label]="t('menu.inicio')" (click)="navegou.emit()">
        @if (recolhido()) {
          <img src="marca/aguia.webp" alt="" width="44" height="28" />
        } @else {
          <img src="marca/logo.webp" alt="" width="176" height="64" />
        }
      </a>
      <nav [attr.aria-label]="t('menu.principal')">
        @for (g of sessao.menu(); track g.id) {
          <section>
            @if (!recolhido()) {
              <h2>{{ t('grupos.' + g.id) }}</h2>
            } @else {
              <hr />
            }
            <ul>
              @for (i of g.itens; track i.id) {
                <li>
                  <a
                    [routerLink]="i.rota"
                    #link
                    routerLinkActive="atual"
                    (isActiveChange)="$event && mostrar(link)"
                    ariaCurrentWhenActive="page"
                    (click)="navegou.emit()"
                    [matTooltip]="t('modulos.' + i.id)"
                    [matTooltipDisabled]="!recolhido()"
                    matTooltipPosition="right"
                  >
                    <cca-icone [desenho]="i.icone" />
                    <span [class.so-leitor]="recolhido()">{{ t('modulos.' + i.id) }}</span>
                  </a>
                </li>
              }
            </ul>
          </section>
        }
        <div class="livre"></div>
      </nav>
      <a
        class="ajuda"
        routerLink="/duvidas"
        routerLinkActive="atual"
        ariaCurrentWhenActive="page"
        [matTooltip]="t('duvidas.titulo')"
        [matTooltipDisabled]="!recolhido()"
        matTooltipPosition="right"
        (click)="navegou.emit()"
      >
        <cca-icone [desenho]="icones.duvidas" />
        <span [class.so-leitor]="recolhido()">{{ t('duvidas.titulo') }}</span>
      </a>
      <button
        type="button"
        class="ajuda"
        [matTooltip]="t('tutorial.ver')"
        [matTooltipDisabled]="!recolhido()"
        matTooltipPosition="right"
        (click)="navegou.emit(); tutorial.abrir()"
      >
        <cca-icone [desenho]="icones.tutorial" />
        <span [class.so-leitor]="recolhido()">{{ t('tutorial.ver') }}</span>
      </button>
      <svg class="onda" viewBox="0 0 268 34" preserveAspectRatio="none" aria-hidden="true">
        <path
          d="M0 6C60 34 130 40 180 24S246 4 268 2V6C240 12 214 26 170 34H70C44 32 20 24 0 18Z"
          fill="#cb0a20"
        />
        <path d="M150 34C196 24 226 6 268 2V-1C226 4 196 18 128 34Z" fill="#fff" />
      </svg>
    </ng-container>
  `,
  styleUrl: './menu-lateral.scss',
})
export class MenuLateral {
  protected readonly sessao = inject(SessaoService);
  protected readonly tutorial = inject(TutorialService);
  protected readonly icones = {
    duvidas: mdiFrequentlyAskedQuestions,
    tutorial: mdiHelpCircleOutline,
  };
  readonly recolhido = input(false);
  readonly navegou = output();

  /** Em telas baixas o menu rola: o item da página atual precisa aparecer. */
  protected mostrar(link: HTMLElement): void {
    link.scrollIntoView?.({ block: 'nearest' });
  }
}
