import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { mdiChevronRight } from '@mdi/js';
import { Avatar } from './avatar';
import { Etiqueta } from './etiqueta';
import { DonoFoto } from './fotos.service';
import { Icone } from './icone';

/** Uma pessoa na lista: o cartão inteiro abre a ficha. Cada tela põe suas linhas (`<li>`) dentro. */
@Component({
  selector: 'cca-cartao-pessoa',
  imports: [Avatar, Etiqueta, Icone, RouterLink],
  template: `
    @let p = pessoa();
    <article [class.parado]="!ativa()">
      <header>
        <cca-avatar [nome]="p.nome" [dono]="dono()" [id]="p.id" [foto]="p.foto" [lado]="56" />
        <div class="nome">
          <div class="titulo" role="heading" aria-level="2">
            <a [routerLink]="destino()">{{ p.nome }}</a>
          </div>
          <p>
            <span class="suave">{{ p.codigo }}</span>
            <cca-etiqueta [tom]="tom()">{{ situacao() }}</cca-etiqueta>
          </p>
        </div>
        <cca-icone class="seta" [desenho]="seta" />
      </header>
      <ul class="linhas-icone">
        <ng-content />
      </ul>
    </article>
  `,
  styles: `
    :host {
      display: block;
      height: 100%;
    }
    article {
      box-sizing: border-box;
      position: relative;
      height: 100%;
      overflow: hidden;
      border: 1px solid var(--linha);
      border-radius: 14px;
      background: var(--superficie);
      box-shadow: var(--sombra);
      transition:
        border-color 0.15s,
        box-shadow 0.15s;
    }
    article:hover {
      border-color: var(--azul);
      box-shadow: 0 6px 18px light-dark(#0a10301f, #0006);
    }
    article:focus-within:has(:focus-visible) {
      outline: 2px solid var(--primaria);
      outline-offset: 2px;
    }
    header {
      display: flex;
      gap: 14px;
      align-items: center;
      padding: 16px;
      background: var(--azul-fundo);
    }
    .parado header {
      background: var(--fundo);
    }
    .parado cca-avatar {
      filter: grayscale(1);
    }
    .nome {
      flex: 1;
      min-width: 0;
    }
    .titulo {
      font-size: 1.125rem;
      font-weight: 700;
      line-height: 1.3;
      overflow-wrap: anywhere;
    }
    .titulo a {
      color: var(--texto);
      text-decoration: none;
      outline: none;
    }
    /* O link cobre o cartão. */
    .titulo a::after {
      content: '';
      position: absolute;
      inset: 0;
    }
    header p {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 10px;
      align-items: center;
      margin: 4px 0 0;
      font-size: 0.875rem;
    }
    .seta {
      flex: none;
      color: var(--azul);
    }
  `,
})
export class CartaoPessoa {
  readonly pessoa = input.required<{ id: number; nome: string; codigo: string; foto: number }>();
  readonly dono = input.required<DonoFoto>();
  readonly destino = input.required<(string | number)[]>();
  /** Texto já traduzido. */
  readonly situacao = input.required<string>();
  readonly tom = input<'neutro' | 'sucesso' | 'aviso' | 'erro'>('neutro');
  /** Quem não está ativo aparece em cinza. */
  readonly ativa = input(true);
  protected readonly seta = mdiChevronRight;
}
