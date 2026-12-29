import { Component, computed, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { TurmaNoPlacar } from './modelos';

/** Os três primeiros. Sem pontos ainda, os lugares ficam em aberto. */
@Component({
  selector: 'cca-podio',
  imports: [TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
      <h2>{{ t('champions.top3') }}</h2>
      <div class="podio">
        @for (l of lugares(); track $index) {
          <div class="lugar p{{ l.posicao }}">
            @if (l.posicao === 1) {
              <div class="taca">
                <svg viewBox="0 0 120 112" aria-hidden="true">
                  <defs>
                    <linearGradient id="ouro" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0" stop-color="#fff3a8" />
                      <stop offset=".45" stop-color="#ffc81a" />
                      <stop offset="1" stop-color="#c07c00" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M34 20H14v8c0 17 11 28 27 29M86 20h20v8c0 17-11 28-27 29"
                    fill="none"
                    stroke="url(#ouro)"
                    stroke-width="8"
                    stroke-linecap="round"
                  />
                  <path d="M30 8h60v32c0 20-13 33-30 33S30 60 30 40Z" fill="url(#ouro)" />
                  <path d="M52 71h16l3 18H49Z" fill="url(#ouro)" />
                  <rect x="36" y="87" width="48" height="10" rx="3" fill="url(#ouro)" />
                  <rect x="30" y="97" width="60" height="13" rx="3" fill="#0f1f7a" />
                  <path
                    d="M38 14v26c0 9 3 16 8 21"
                    fill="none"
                    stroke="#fff"
                    stroke-width="4"
                    stroke-linecap="round"
                    opacity=".6"
                  />
                  <image
                    class="aguia"
                    href="/marca/champions-taca.png"
                    x="40.5"
                    y="23"
                    width="39"
                    height="26"
                  />
                </svg>
              </div>
            }
            <div class="cartao-podio">
              @if (l.turma; as x) {
                @if (x.emoji) {
                  <div class="emoji" aria-hidden="true">{{ x.emoji }}</div>
                }
                <div class="nome" [class.longo]="x.nome.length > 8">{{ x.nome }}</div>
                <div class="professor">{{ x.professor }}</div>
                <div class="numero">
                  {{ x.pontos }}<small>{{ t('champions.pontos') }}</small>
                </div>
                <span class="subiu">{{ t('champions.na_semana', { n: x.semana }) }}</span>
              } @else {
                <div class="emoji" aria-hidden="true">?</div>
                <div class="professor">
                  {{ t(l.posicao === 1 ? 'champions.quem_sera' : 'champions.vaga') }}
                </div>
              }
            </div>
            <div class="degrau">
              <span
                >{{ l.posicao }}<sup>{{ ordinais[l.posicao - 1] }}</sup></span
              ><span>place</span>
            </div>
          </div>
        }
      </div>
    </ng-container>
  `,
  styleUrl: './podio.scss',
})
export class Podio {
  readonly turmas = input.required<TurmaNoPlacar[]>();
  protected readonly ordinais = ['st', 'nd', 'rd'];
  /** Segundo à esquerda, primeiro no meio, terceiro à direita. */
  protected readonly lugares = computed(() => {
    const tres = this.turmas().length >= 3 ? this.turmas().slice(0, 3) : [];
    const vencem = tres.filter((x) => x.pontos > 0);
    return [1, 0, 2].map((i) => ({
      turma: vencem[i] as TurmaNoPlacar | undefined,
      posicao: vencem[i]?.posicao ?? i + 1,
    }));
  });
}
