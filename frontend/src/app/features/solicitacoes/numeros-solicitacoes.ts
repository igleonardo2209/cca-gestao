import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { mdiCheckCircleOutline, mdiClockAlertOutline, mdiProgressWrench } from '@mdi/js';
import { PreferenciasService } from '../../core/preferencias.service';
import { Icone } from '../../shared/icone';
import { CONTADAS, SituacaoContada, Solicitacao } from './modelos';

const ICONES: Record<SituacaoContada, string> = {
  ABERTA: mdiClockAlertOutline,
  ANDAMENTO: mdiProgressWrench,
  CONCLUIDA: mdiCheckCircleOutline,
};

/** Quantas estão pendentes, em andamento e realizadas. Cada número abre a lista dele. */
@Component({
  selector: 'cca-numeros-solicitacoes',
  imports: [Icone, RouterLink, TranslocoDirective],
  template: `
    <ul *transloco="let t">
      @for (n of numeros(); track n.situacao) {
        <li>
          <a
            routerLink="/solicitacoes"
            [queryParams]="{ situacao: n.situacao === escolhida() ? null : n.situacao }"
            [class]="n.situacao"
            [attr.aria-current]="n.situacao === escolhida() ? 'true' : null"
          >
            <span class="selo"><cca-icone [desenho]="icones[n.situacao]" /></span>
            <strong>{{ n.total }}</strong>
            <span class="rotulo">{{ t('solicitacoes.total_' + n.situacao) }}</span>
          </a>
        </li>
      }
    </ul>
  `,
  styles: `
    ul {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 12px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    a {
      --tom: var(--vermelho);
      --tom-fundo: var(--vermelho-fundo);
      --tom-selo: var(--vermelho-selo);
      box-sizing: border-box;
      display: grid;
      grid-template-columns: auto 1fr;
      column-gap: 14px;
      align-items: center;
      height: 100%;
      padding: 14px 16px;
      border: 1px solid color-mix(in srgb, var(--tom) 35%, transparent);
      border-radius: 12px;
      background: var(--tom-fundo);
      color: var(--texto);
      text-decoration: none;

      &:hover,
      &[aria-current] {
        border-color: var(--tom);
        box-shadow: inset 0 0 0 1px var(--tom);
      }
    }
    .ANDAMENTO {
      --tom: var(--laranja);
      --tom-fundo: var(--laranja-fundo);
      --tom-selo: var(--laranja-selo);
    }
    .CONCLUIDA {
      --tom: var(--sucesso);
      --tom-fundo: light-dark(#eaf6f0, #10291f);
      --tom-selo: light-dark(#cdeadc, #1d4a38);
    }
    .selo {
      grid-row: span 2;
      display: grid;
      place-items: center;
      width: 48px;
      height: 48px;
      border-radius: 12px;
      background: var(--tom-selo);
      color: var(--tom);
    }
    strong {
      font-size: 2rem;
      line-height: 1.1;
    }
    .rotulo {
      font-weight: 600;
    }
    @media (max-width: 767px) {
      ul {
        gap: 8px;
      }
      a {
        grid-template-columns: minmax(0, 1fr);
        align-content: start;
        justify-items: center;
        padding: 12px 4px;
        text-align: center;
      }
      .selo {
        grid-row: auto;
        width: 36px;
        height: 36px;
        margin-bottom: 4px;
      }
      .rotulo {
        font-size: 0.8125rem;
      }
    }
  `,
})
export class NumerosSolicitacoes {
  // Relê os textos quando o idioma muda.
  protected readonly preferencias = inject(PreferenciasService).atual;
  readonly itens = input.required<Solicitacao[]>();
  readonly escolhida = input<SituacaoContada | null>(null);
  protected readonly icones = ICONES;
  protected readonly numeros = computed(() =>
    CONTADAS.map((situacao) => ({
      situacao,
      total: this.itens().filter((s) => s.situacao === situacao).length,
    })),
  );
}
