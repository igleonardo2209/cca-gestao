import { Component, computed, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { PontoNoHistorico } from '../tv/modelos';
import { SeloPonto } from './selo-ponto';

const A_VISTA = 6;

/** O que deu os pontos, quem pontuou e a conta. */
@Component({
  selector: 'cca-cartao-ponto',
  imports: [MatButtonModule, RouterLink, SeloPonto, TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
      @let x = ponto();
      @let origem =
        t(
          x.origem === 'CLUBE'
            ? 'champions.pela_presenca'
            : x.origem === 'THEMATIC'
              ? 'champions.pela_nota'
              : x.por
                ? 'champions.a_mao_por'
                : 'champions.a_mao',
          { nome: x.por }
        );
      <div class="topo">
        <cca-selo-ponto [tipo]="x.tipo" />
        <div class="titulo">
          <h4>{{ x.criterio || t('champions.forma_removida') }}</h4>
          <span class="suave">{{ origem }}</span>
          @if (x.tema) {
            <span class="tema">“{{ x.tema }}”</span>
          }
        </div>
        <strong class="total">+{{ x.total }}</strong>
      </div>
      @if (comTurma()) {
        <p class="turma">
          <span aria-hidden="true">{{ x.emoji }}</span> {{ x.turma }}
        </p>
      }
      @if (x.alunos.length) {
        <ul class="alunos">
          @for (a of x.alunos.slice(0, aVista); track $index) {
            <li>{{ a }}</li>
          }
        </ul>
        @if (escondidos().length) {
          <details>
            <summary>{{ t('champions.mais_alunos', { n: escondidos().length }) }}</summary>
            <ul class="alunos">
              @for (a of escondidos(); track $index) {
                <li>{{ a }}</li>
              }
            </ul>
          </details>
        }
      }
      <div class="pe">
        <span class="suave">{{
          t(x.quantidade === 1 ? 'champions.conta_um' : 'champions.conta', {
            n: x.quantidade,
            cada: x.cada,
          })
        }}</span>
        @if (x.rota) {
          <a
            mat-stroked-button
            [routerLink]="x.rota"
            [attr.aria-label]="t('thematic.abrir') + ': ' + origem + ', ' + (x.tema || x.turma)"
            >{{ t('thematic.abrir') }}</a
          >
        }
      </div>
    </ng-container>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 12px;
      height: 100%;
      box-sizing: border-box;
      padding: 16px;
      border: 1px solid var(--linha);
      border-radius: 14px;
      background: var(--superficie);
      box-shadow: var(--sombra);
    }
    .topo {
      display: flex;
      align-items: flex-start;
      gap: 12px;
    }
    .titulo {
      flex: 1;
      min-width: 0;
      overflow-wrap: anywhere;
    }
    .titulo > * {
      display: block;
      margin: 0;
    }
    h4 {
      font-size: 1rem;
    }
    .tema {
      font-weight: 600;
    }
    .total {
      color: var(--sucesso);
      font-size: 1.5rem;
      line-height: 1.2;
      font-variant-numeric: tabular-nums;
    }
    .turma {
      margin: 0;
      font-weight: 600;
    }
    .alunos {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .alunos li {
      padding: 3px 10px;
      border-radius: 14px;
      background: var(--realce);
      font-size: 0.875rem;
      overflow-wrap: anywhere;
    }
    summary {
      min-height: 32px;
      color: var(--primaria);
      font-size: 0.875rem;
      font-weight: 600;
      line-height: 32px;
      cursor: pointer;
    }
    .pe {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-top: auto;
      padding-top: 12px;
      border-top: 1px solid var(--linha);
    }
  `,
})
export class CartaoPonto {
  readonly ponto = input.required<PontoNoHistorico>();
  /** Com uma turma só na tela, o nome dela já está no título. */
  readonly comTurma = input(true);
  protected readonly aVista = A_VISTA;
  protected readonly escondidos = computed(() => this.ponto().alunos.slice(A_VISTA));
}
