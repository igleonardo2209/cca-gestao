import { Component, computed, inject, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { PreferenciasService } from '../../core/preferencias.service';
import { Icone } from '../../shared/icone';
import { ICONE_TIPO } from '../calendario/aparencia';
import { semAula } from '../calendario/modelos';
import { EventoTv } from './modelos';

/** Os próximos eventos e feriados da escola toda. */
@Component({
  selector: 'cca-eventos-tv',
  imports: [Icone, TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
      @for (e of linhas(); track $index) {
        <article [class.folga]="e.folga">
          <div class="dia">
            <strong>{{ e.dia }}</strong><span>{{ e.mes }}</span>
          </div>
          <div class="sobre">
            <p class="tipo">
              <cca-icone [desenho]="e.icone" />{{ t('calendario.' + e.tipo) }}
              @if (e.folga) {
                <b>{{ t('tv.sem_aula') }}</b>
              }
            </p>
            <h2>{{ e.titulo }}</h2>
            <p>{{ e.quando }}</p>
          </div>
          @if (e.agora) {
            <span class="agora">{{ t('tv.hoje') }}</span>
          }
        </article>
      }
    </ng-container>
  `,
  styles: `
    @use 'tv' as *;

    :host {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      grid-template-rows: repeat(3, minmax(0, 1fr));
      gap: u(1.4);
      min-height: 0;
    }
    article {
      position: relative;
      display: flex;
      align-items: center;
      gap: u(2);
      min-width: 0;
      padding-right: u(2);
      overflow: hidden;
      border-radius: u(1.4);
      background: #fff;
      color: var(--tinta);
      box-shadow: 0 u(1) u(2.5) rgb(0 0 0 / 35%);
    }
    .dia {
      flex: none;
      align-self: stretch;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      width: u(12);
      background: var(--marinho);
      color: #fff;
      strong {
        @include titulo(6.4);
      }
      span {
        @include titulo(2);
      }
    }
    .folga .dia {
      background: var(--vermelho);
    }
    .sobre {
      min-width: 0;
      p {
        margin: 0;
        color: var(--suave);
        font-size: u(1.5);
        font-weight: 600;
      }
    }
    h2 {
      margin: u(0.5) 0;
      color: var(--marinho);
      font: 800 u(2.4) / 1.15 var(--texto);
      overflow-wrap: anywhere;
    }
    .sobre .tipo {
      display: flex;
      align-items: center;
      gap: u(0.6);
      font-size: u(1.3);
      cca-icone {
        width: u(1.8);
        height: u(1.8);
      }
      b {
        padding: u(0.15) u(0.9);
        border-radius: u(2);
        background: var(--vermelho);
        color: #fff;
        font-size: u(1.05);
      }
    }
    .agora {
      position: absolute;
      top: 0;
      right: 0;
      padding: u(0.4) u(1.4);
      border-radius: 0 0 0 u(1.2);
      background: var(--ouro);
      color: #5c4000;
      @include titulo(1.4);
    }
    @include em-pe {
      :host {
        grid-template: none / 1fr;
      }
      article {
        min-height: 110px;
        gap: 14px;
      }
      .dia {
        width: 84px;
      }
      .sobre {
        padding: 10px 0;
      }
      h2 {
        font-size: u(2);
      }
    }
  `,
})
export class EventosTv {
  private readonly preferencias = inject(PreferenciasService).atual;
  readonly eventos = input.required<EventoTv[]>();
  readonly hoje = input.required<string>();
  protected readonly linhas = computed(() =>
    this.eventos().map((e) => {
      const dia = e.fim > e.inicio ? { day: 'numeric' as const, month: 'long' as const } : null;
      const horas = [e.horaInicio, e.horaFim].filter(Boolean).join(' – ');
      return {
        ...e,
        icone: ICONE_TIPO[e.tipo],
        folga: semAula(e.tipo),
        agora: e.inicio <= this.hoje() && e.fim >= this.hoje(),
        dia: Number(e.inicio.slice(8)),
        mes: this.texto(e.inicio, { month: 'short' }).replace('.', ''),
        quando: [
          dia
            ? `${this.texto(e.inicio, dia)} – ${this.texto(e.fim, dia)}`
            : this.texto(e.inicio, { weekday: 'long' }),
          horas,
        ]
          .filter(Boolean)
          .join(' · '),
      };
    }),
  );
  private texto(data: string, opcoes: Intl.DateTimeFormatOptions): string {
    return new Date(`${data}T12:00:00`).toLocaleDateString(this.preferencias().idioma, opcoes);
  }
}
