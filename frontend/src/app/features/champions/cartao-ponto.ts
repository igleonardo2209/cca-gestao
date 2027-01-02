import { Component, computed, input, signal } from '@angular/core';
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
      <cca-selo-ponto [tipo]="x.tipo" />
      <div class="texto">
        <h4>
          {{ x.criterio || t('champions.forma_removida') }}
          @if (comTurma()) {
            <span class="turma"
              ><span aria-hidden="true">{{ x.emoji }}</span> {{ x.turma }}</span
            >
          }
        </h4>
        <p class="suave">{{ origem }}{{ x.tema ? ': ' + x.tema : '' }}</p>
      </div>
      @if (x.alunos.length) {
        <p class="alunos">
          {{ x.alunos.slice(0, aVista).join(', ') }}
          @if (escondidos().length) {
            <button type="button" [attr.aria-expanded]="aberto()" (click)="aberto.set(!aberto())">
              {{
                aberto()
                  ? t('champions.menos_alunos')
                  : t('champions.mais_alunos', { n: escondidos().length })
              }}
            </button>
            @if (aberto()) {
              {{ escondidos().join(', ') }}
            }
          }
        </p>
      }
      <div class="conta">
        <strong>+{{ x.total }}</strong>
        <span class="suave">{{
          t(x.quantidade === 1 ? 'champions.conta_um' : 'champions.conta', {
            n: x.quantidade,
            cada: x.cada,
          })
        }}</span>
      </div>
      @if (x.rota) {
        <a
          mat-stroked-button
          [routerLink]="x.rota"
          [attr.aria-label]="t('thematic.abrir') + ': ' + origem + ', ' + (x.tema || x.turma)"
          >{{ t('thematic.abrir') }}</a
        >
      }
    </ng-container>
  `,
  styles: `
    :host {
      display: flex;
      align-items: center;
      gap: 6px 14px;
      padding: 6px 14px;
      border: 1px solid var(--linha);
      border-radius: 12px;
      background: var(--superficie);
      font-size: 0.875rem;
    }
    cca-selo-ponto {
      width: 36px;
      height: 36px;
    }
    .texto,
    .alunos {
      flex: 1;
      min-width: 0;
      overflow-wrap: anywhere;
    }
    h4,
    p {
      margin: 0;
    }
    h4 {
      font-size: 0.9375rem;
    }
    .turma {
      display: inline-block;
      margin-left: 8px;
      font-weight: 500;
    }
    .alunos button {
      padding: 4px 6px;
      border: 0;
      background: none;
      color: var(--primaria);
      font: inherit;
      font-weight: 600;
      cursor: pointer;
    }
    .conta {
      text-align: right;
    }
    .conta > * {
      display: block;
      white-space: nowrap;
    }
    .conta strong {
      color: var(--sucesso);
      font-size: 1.125rem;
      line-height: 1.3;
      font-variant-numeric: tabular-nums;
    }
    .conta .suave {
      font-size: 0.8125rem;
    }
    @media (max-width: 1023px) {
      :host {
        flex-wrap: wrap;
        padding: 10px 12px;
      }
      .texto {
        flex-basis: calc(100% - 50px);
      }
      .alunos {
        flex-basis: 100%;
        margin-left: 50px;
      }
      .turma {
        display: block;
        margin: 0;
      }
      .conta {
        display: flex;
        flex: 1;
        align-items: baseline;
        gap: 8px;
        margin-left: 50px;
      }
    }
  `,
})
export class CartaoPonto {
  readonly ponto = input.required<PontoNoHistorico>();
  /** Com uma turma só na tela, o nome dela já está no título. */
  readonly comTurma = input(true);
  protected readonly aVista = A_VISTA;
  protected readonly aberto = signal(false);
  protected readonly escondidos = computed(() => this.ponto().alunos.slice(A_VISTA));
}
