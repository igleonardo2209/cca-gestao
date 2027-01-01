import { Component, computed, inject, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { PreferenciasService } from '../../core/preferencias.service';
import { Icone } from '../../shared/icone';
import { ICONE_TIPO } from '../calendario/aparencia';
import { semAula } from '../calendario/modelos';
import { LetraQueCabe } from './letra-que-cabe';
import { EventoTv } from './modelos';

/** Os próximos eventos e feriados da escola toda. O número ímpar dá ao mais próximo a linha inteira. */
@Component({
  selector: 'cca-eventos-tv',
  imports: [Icone, LetraQueCabe, TranslocoDirective],
  template: `
    <div
      class="lista"
      *transloco="let t"
      [class.impar]="linhas().length % 2 === 1"
      [class.dois]="linhas().length === 2"
      ccaLetra="1"
      menor="0.5"
      [itens]="linhas()"
      [cabe]="cabe"
    >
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
    </div>
  `,
  styles: `
    @use 'tv' as *;

    :host {
      display: grid;
      min-height: 0;
    }
    .lista {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      grid-auto-rows: minmax(0, 1fr);
      gap: u(1.4);
      min-height: 0;
    }
    .lista.dois {
      grid-template-columns: minmax(0, 1fr);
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
      background: linear-gradient(120deg, #fff 55%, #e6eafb);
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
      width: u(14);
      padding-right: u(1.6);
      // O corte inclinado da marca, com um risco fino ao lado.
      background: linear-gradient(#1b2f9f, var(--marinho));
      clip-path: polygon(0 0, 100% 0, calc(100% - #{u(2.8)}) 100%, 0 100%);
      color: #fff;
      strong {
        @include titulo(6.4);
      }
      span {
        @include titulo(2);
      }
    }
    .folga .dia {
      background: linear-gradient(var(--vermelho), #b5060f);
    }
    // O mais próximo, sozinho na linha, fala mais alto.
    @include deitada {
      .impar article:first-of-type {
        grid-column: 1 / -1;
      }
      .impar article:first-of-type,
      .dois article {
        gap: u(3);
        .dia {
          width: u(22);
          strong {
            font-size: u(8.4);
          }
          span {
            font-size: u(2.6);
          }
        }
        h2 {
          font-size: calc(#{u(4)} * var(--letra, 1));
        }
        .sobre > p:last-child {
          font-size: u(2);
        }
      }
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
      font: 800 calc(#{u(2.4)} * var(--letra, 1)) / 1.15 var(--texto);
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
      .lista,
      .lista.dois {
        grid-template: none / minmax(0, 1fr);
      }
      article {
        min-height: 110px;
        gap: 14px;
      }
      .dia {
        width: 92px;
        padding-right: 12px;
        strong {
          font-size: 36px;
        }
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
  /** O texto de cada cartão não passa da altura dele. */
  protected readonly cabe = (lista: HTMLElement): boolean =>
    [...lista.querySelectorAll<HTMLElement>('.sobre')].every(
      (s) => s.offsetHeight <= s.parentElement!.clientHeight,
    );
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
