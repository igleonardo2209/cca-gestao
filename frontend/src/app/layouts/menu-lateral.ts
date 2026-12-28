import { Component, inject, input, output } from '@angular/core';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { SessaoService } from '../core/sessao.service';
import { Icone } from '../shared/icone';

@Component({
  selector: 'cca-menu-lateral',
  imports: [Icone, MatTooltipModule, RouterLink, RouterLinkActive, TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
      <a class="marca" routerLink="/" [attr.aria-label]="t('menu.inicio')" (click)="navegou.emit()">
        @if (recolhido()) {
          <img src="marca/aguia.webp" alt="" width="44" height="28" />
        } @else {
          <img src="marca/logo.webp" alt="" width="168" height="61" />
        }
      </a>
      <nav [attr.aria-label]="t('menu.principal')">
        @for (g of sessao.menu(); track g.id) {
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
                  routerLinkActive="atual"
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
        }
      </nav>
    </ng-container>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      height: 100%;
      background: var(--menu);
      color: var(--menu-texto);
    }
    .marca {
      display: grid;
      place-items: center;
      height: 92px;
      flex: none;
    }
    nav {
      overflow-y: auto;
      padding: 0 12px 24px;
      scrollbar-width: thin;
      scrollbar-color: #4a5f9f transparent;
    }
    h2 {
      font-size: 0.8125rem;
      font-weight: 600;
      margin: 16px 12px 4px;
      color: #a9bbee;
    }
    hr {
      border: 0;
      border-top: 1px solid #2a3f85;
      margin: 8px 4px;
    }
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    li a {
      display: flex;
      align-items: center;
      gap: 12px;
      min-height: 44px;
      padding: 0 12px;
      border-radius: 8px;
      color: inherit;
      text-decoration: none;
      font-size: 0.9375rem;
      box-shadow: inset 0 0 0 var(--menu-marca);
    }
    li a:hover {
      background: #ffffff14;
    }
    li a.atual {
      background: #ffffff24;
      color: #fff;
      font-weight: 600;
      box-shadow: inset 4px 0 0 var(--menu-marca);
    }
    a:focus-visible {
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
  readonly recolhido = input(false);
  readonly navegou = output();
}
