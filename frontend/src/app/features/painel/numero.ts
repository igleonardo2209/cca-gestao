import { Component, input } from '@angular/core';
import { Params, RouterLink } from '@angular/router';
import { Icone } from '../../shared/icone';

/** Um número do dashboard. O cartão inteiro leva aos registros. */
@Component({
  selector: 'cca-numero',
  imports: [Icone, RouterLink],
  template: `
    <a class="cartao" [routerLink]="rota()" [queryParams]="filtro()">
      <span class="selo"><cca-icone [desenho]="icone()" /></span>
      <span>
        <span class="rotulo">{{ rotulo() }}</span>
        <strong>{{ valor() }}</strong>
        @if (detalhe()) {
          <span class="suave">{{ detalhe() }}</span>
        }
      </span>
    </a>
  `,
  styles: `
    a {
      display: flex;
      flex-wrap: wrap;
      gap: 12px 16px;
      align-items: flex-start;
      height: 100%;
      box-sizing: border-box;
      color: var(--texto);
      text-decoration: none;
      transition: border-color 0.15s;
    }
    a:hover {
      border-color: var(--primaria);
    }
    .selo {
      display: grid;
      place-items: center;
      width: 44px;
      height: 44px;
      border-radius: 12px;
      background: var(--realce);
      color: var(--primaria);
    }
    .rotulo,
    .suave,
    strong {
      display: block;
    }
    strong {
      font-size: 2rem;
      line-height: 1.2;
    }
    .suave {
      font-size: 0.875rem;
    }
  `,
})
export class Numero {
  readonly icone = input.required<string>();
  readonly rotulo = input.required<string>();
  readonly valor = input.required<number>();
  readonly detalhe = input('');
  readonly rota = input.required<string>();
  readonly filtro = input<Params>();
}
