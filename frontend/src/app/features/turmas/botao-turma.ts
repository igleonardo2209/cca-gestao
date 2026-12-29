import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SessaoService } from '../../core/sessao.service';

/** Nome da turma em um botão que abre o perfil dela. Quem não alcança todas as turmas vê só o nome. */
@Component({
  selector: 'cca-botao-turma',
  imports: [RouterLink],
  template: `
    @let x = turma();
    @if (abre) {
      <a class="botao" [routerLink]="['/turmas', x.id]"
        ><span aria-hidden="true">{{ x.emoji }}</span
        >{{ x.nome }}</a
      >
    } @else {
      <span class="botao"
        ><span aria-hidden="true">{{ x.emoji }}</span
        >{{ x.nome }}</span
      >
    }
  `,
  styles: `
    :host {
      display: inline-flex;
      max-width: 100%;
    }
    .botao {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      box-sizing: border-box;
      min-height: 32px;
      padding: 4px 10px;
      border: 1px solid var(--linha);
      border-radius: 10px;
      background: var(--superficie);
      color: var(--texto);
      font-size: 0.875rem;
      font-weight: 600;
      line-height: 1.3;
      text-decoration: none;
      overflow-wrap: anywhere;
    }
    a.botao {
      /* Fica por cima do link que cobre o cartão. */
      position: relative;
      z-index: 1;
      color: var(--primaria);
      transition:
        border-color 0.15s,
        background 0.15s;
    }
    a.botao:hover {
      border-color: var(--primaria);
      background: var(--realce);
    }
    @media (pointer: coarse) {
      .botao {
        min-height: 40px;
      }
    }
  `,
})
export class BotaoTurma {
  readonly turma = input.required<{ id: number; nome: string; emoji: string }>();
  protected readonly abre = inject(SessaoService).alcancaTodos('turmas:ver');
}
