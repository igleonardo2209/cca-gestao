import { Component, inject, input, output } from '@angular/core';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { mdiHelpCircleOutline } from '@mdi/js';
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
      <button
        type="button"
        class="ajuda"
        [matTooltip]="t('tutorial.ver')"
        [matTooltipDisabled]="!recolhido()"
        matTooltipPosition="right"
        (click)="navegou.emit(); tutorial.abrir()"
      >
        <cca-icone [desenho]="icone" />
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
  styles: `
    :host {
      position: relative;
      isolation: isolate;
      display: flex;
      flex-direction: column;
      height: 100%;
      background: linear-gradient(#061a49, var(--menu) 40%);
      color: var(--menu-texto);
    }
    /* A águia da marca: suave atrás dos itens e mais forte quando sobra espaço abaixo deles. */
    :host(:not(.estreito))::before,
    .livre::after {
      content: '';
      position: absolute;
      inset: auto 24px 106px;
      z-index: -1;
      aspect-ratio: 960 / 639;
      background: url('/marca/aguia-menu.svg') center / contain no-repeat;
      opacity: 0.4;
    }
    .livre {
      flex: 1;
      container-type: size;
      position: relative;
      margin-bottom: -16px;
    }
    .livre::after {
      display: none;
      inset: auto 8px 4px;
      opacity: 1;
    }
    @container (min-height: 156px) and (min-width: 200px) {
      .livre::after {
        display: block;
      }
    }
    .marca {
      display: grid;
      place-items: center;
      height: 104px;
      flex: none;
    }
    :host(.estreito) .marca {
      height: 84px;
    }
    .ajuda {
      display: flex;
      gap: 14px;
      align-items: center;
      flex: none;
      min-height: 44px;
      margin: 10px 20px 14px;
      padding: 0 14px;
      border: 1px solid #8f9cc4;
      border-radius: 10px;
      background: #0d2150cc;
      color: inherit;
      font: inherit;
      font-size: 0.9375rem;
      font-weight: 600;
      cursor: pointer;
    }
    :host(.estreito) .ajuda {
      margin-inline: 14px;
      padding: 0 11px;
    }
    .ajuda:hover {
      background: #ffffff24;
    }
    .onda {
      flex: none;
      display: block;
      width: 100%;
      height: 34px;
    }
    nav {
      display: flex;
      flex-direction: column;
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      padding: 0 16px 16px;
      scrollbar-width: thin;
      scrollbar-color: #4a5f9f transparent;
    }
    h2 {
      font-size: 0.875rem;
      font-weight: 500;
      margin: 14px 12px 6px;
      color: #c3ccea;
    }
    section {
      flex: none;
    }
    section:first-child h2 {
      margin-top: 0;
    }
    section + section + section {
      margin-top: 10px;
      border-top: 1px solid #ffffff2e;
    }
    hr {
      border: 0;
      margin: 8px 0;
    }
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    li a {
      display: flex;
      align-items: center;
      gap: 14px;
      min-height: 38px;
      padding: 0 4px 0 12px;
      border-radius: 8px;
      color: inherit;
      text-decoration: none;
      font-size: 0.9375rem;
      font-weight: 600;
    }
    :host(.estreito) li a {
      padding: 0 10px;
    }
    @media (pointer: coarse) {
      li a {
        min-height: 44px;
      }
    }
    li a:hover {
      background: #ffffff1a;
    }
    li a.atual {
      background: var(--menu-ativo);
      color: #fff;
    }
    a:focus-visible,
    button:focus-visible {
      outline-color: #fff;
      outline-offset: -3px;
    }
    li cca-icone {
      width: 1.375rem;
      height: 1.375rem;
    }
  `,
})
export class MenuLateral {
  protected readonly sessao = inject(SessaoService);
  protected readonly tutorial = inject(TutorialService);
  protected readonly icone = mdiHelpCircleOutline;
  readonly recolhido = input(false);
  readonly navegou = output();

  /** Em telas baixas o menu rola: o item da página atual precisa aparecer. */
  protected mostrar(link: HTMLElement): void {
    link.scrollIntoView?.({ block: 'nearest' });
  }
}
