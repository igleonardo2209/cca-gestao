import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { PreferenciasService } from '../../core/preferencias.service';
import { PontoGrafico } from '../../shared/grafico';

/** Cada idioma tem sempre a mesma cor, com qualquer filtro. Os criados pela escola usam as de reserva. */
const FIXAS: Record<string, string> = { Inglês: '--grafico', Espanhol: '--grafico-2' };
const RESERVA = ['--laranja', '--roxo', '--sucesso', '--suave'];
const ESPACO = 0.6;

/** Partes de um total. A legenda ao lado traz nome, quantidade, percentual e link. */
@Component({
  selector: 'cca-rosca',
  imports: [RouterLink, TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
      <svg viewBox="0 0 42 42" aria-hidden="true">
        @for (f of fatias(); track f.nome) {
          <circle
            cx="21"
            cy="21"
            r="15.9155"
            [style.stroke]="f.cor"
            [attr.stroke-dasharray]="f.traco"
            [attr.stroke-dashoffset]="f.inicio"
          >
            <title>{{ f.nome }}: {{ f.texto }} ({{ f.parte }})</title>
          </circle>
        }
        <text x="21" y="21.4" class="total">{{ total() }}</text>
        <text x="21" y="25.6" class="legenda">{{ t('grafico.centro') }}</text>
      </svg>
      <ul>
        @for (f of fatias(); track f.nome) {
          <li>
            <i [style.background]="f.cor"></i>
            @if (f.rota) {
              <a [routerLink]="f.rota" [queryParams]="f.filtro">{{ f.nome }}</a>
            } @else {
              <strong>{{ f.nome }}</strong>
            }
            <span>{{
              f.valor === 1 ? t('grafico.alunos_1') : t('grafico.alunos_n', { n: f.texto })
            }}</span>
            <span class="parte">{{ f.parte }}</span>
          </li>
        }
      </ul>
    </ng-container>
  `,
  styles: `
    :host {
      display: flex;
      flex-wrap: wrap;
      gap: 20px 28px;
      align-items: center;
      padding: 4px 0;
    }
    svg {
      flex: none;
      width: clamp(170px, 40cqi, 210px);
      max-width: 100%;
    }
    circle {
      fill: none;
      stroke-width: 6.4;
    }
    text {
      fill: var(--texto);
      text-anchor: middle;
    }
    .total {
      font-size: 7px;
      font-weight: 800;
    }
    .legenda {
      font-size: 3px;
      fill: var(--suave);
    }
    ul {
      flex: 1 1 215px;
      min-width: 0;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li {
      display: grid;
      grid-template-columns: 18px 1fr auto 2.75em;
      gap: 10px;
      align-items: center;
      padding: 12px 0;
    }
    li + li {
      border-top: 1px solid var(--linha);
    }
    i {
      width: 18px;
      height: 18px;
      border-radius: 5px;
    }
    a,
    strong {
      min-width: 0;
      overflow-wrap: anywhere;
      color: var(--texto);
      font-weight: 700;
    }
    a {
      padding: 4px 0;
      text-decoration: underline;
      text-decoration-color: var(--contorno);
      text-underline-offset: 4px;
    }
    a:hover {
      text-decoration-color: var(--primaria);
    }
    .parte {
      text-align: right;
      font-variant-numeric: tabular-nums;
    }
  `,
})
export class Rosca {
  private readonly preferencias = inject(PreferenciasService).atual;
  readonly pontos = input.required<PontoGrafico[]>();
  protected readonly total = computed(() =>
    this.pontos().reduce((soma, p) => soma + (p.valor ?? 0), 0),
  );
  protected readonly fatias = computed(() => {
    const total = this.total();
    const outros = this.pontos()
      .map((p) => p.nome)
      .filter((n) => !(n in FIXAS))
      .sort();
    const espaco = this.pontos().length > 1 ? ESPACO : 0;
    let antes = 0;
    return this.pontos().map((p) => {
      const parte = ((p.valor ?? 0) / total) * 100;
      const inicio = 25 - antes;
      antes += parte;
      return {
        ...p,
        cor: `var(${FIXAS[p.nome] ?? RESERVA[Math.min(outros.indexOf(p.nome), RESERVA.length - 1)]})`,
        parte: (parte / 100).toLocaleString(this.preferencias().idioma, { style: 'percent' }),
        traco: `${Math.max(parte - espaco, 0.1)} ${100 - Math.max(parte - espaco, 0.1)}`,
        inicio,
      };
    });
  });
}
