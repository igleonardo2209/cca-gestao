import { Component, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { Papel } from './modelos';

/** Topo dos documentos: logo, dados da escola e, à direita, o título que cada documento traz. */
@Component({
  selector: 'cca-papel-topo',
  imports: [TranslocoDirective],
  template: `
    <ng-container *transloco="let t; lang: idioma()">
      <div class="escola">
        @if (papel().logo; as logo) {
          <img class="propria" [src]="logo" [alt]="papel().nome" />
        } @else {
          <span class="logo"
            ><img src="marca/logo.webp" [alt]="papel().nome" width="936" height="340"
          /></span>
        }
        <div class="linhas-papel">
          <strong>{{ papel().nome }}</strong>
          @for (l of papel().linhas; track l.item) {
            <span>
              @if (l.item === 'cnpj' || l.item === 'responsavel') {
                {{ t('configuracoes.' + l.item) }}:
              }
              {{ l.valor }}</span
            >
          }
        </div>
      </div>
      <div><ng-content /></div>
      @if (papel().cabecalho) {
        <p>{{ papel().cabecalho }}</p>
      }
    </ng-container>
  `,
  styles: `
    :host {
      display: flex;
      flex-wrap: wrap;
      gap: 16px 24px;
      align-items: center;
      justify-content: space-between;
    }
    .escola {
      display: flex;
      flex-wrap: wrap;
      gap: 12px 16px;
      align-items: center;
      flex: 1 1 320px;
      min-width: 0;
    }
    /* A logo do sistema tem letras brancas: precisa do fundo azul também no papel. */
    .logo {
      background: var(--menu);
      border-radius: 8px;
      padding: 10px 16px;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .logo img {
      display: block;
      width: 150px;
      height: auto;
    }
    .propria {
      max-width: 180px;
      max-height: 90px;
      padding: 6px;
      border-radius: 8px;
      background: #fff;
    }
    .linhas-papel {
      display: grid;
      flex: 1 1 180px;
      min-width: 0;
      font-size: 0.8125rem;
      overflow-wrap: anywhere;
    }
    .linhas-papel strong {
      font-size: 1rem;
    }
    .linhas-papel span,
    p {
      white-space: pre-line;
    }
    p {
      flex-basis: 100%;
    }
  `,
})
export class PapelTopo {
  readonly papel = input.required<Papel>();
  /** Documento oficial fixa o português; sem isto, segue o idioma da tela. */
  readonly idioma = input<string>();
}
