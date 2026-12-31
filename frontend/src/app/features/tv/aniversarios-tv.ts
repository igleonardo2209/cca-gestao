import { Component, computed, inject, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { PreferenciasService } from '../../core/preferencias.service';
import { FotoTv } from './foto-tv';
import { AniversarianteTv } from './modelos';

/** Os do mês em cartões. Quem faz hoje ganha também um destaque grande ao lado. */
@Component({
  selector: 'cca-aniversarios-tv',
  imports: [FotoTv, TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
      @if (deHoje().length) {
        <section class="hoje" [class.varios]="deHoje().length > 1">
          <h2>{{ t('tv.parabens') }}</h2>
          <div class="festa">
            @for (p of deHoje(); track p.dono + p.id) {
              <div class="pessoa">
                <cca-foto-tv [pessoa]="p" [lado]="deHoje().length > 1 ? 9 : 19" />
                <strong>{{ p.nome }}</strong>
                <span>{{ p.emoji }} {{ p.turma || t('tv.equipe') }}</span>
                @if (p.idade) {
                  <em>{{ t('tv.anos', { n: p.idade }) }}</em>
                }
              </div>
            }
          </div>
          <p>{{ t('tv.faz_hoje') }} 🎉</p>
        </section>
      }
      <section class="mes">
        <h2>{{ mes() }}</h2>
        <ul [class.largo]="!deHoje().length" [class.poucos]="poucos()">
          @for (p of pessoas(); track p.dono + p.id) {
            <li [class.agora]="p.hoje">
              <cca-foto-tv [pessoa]="p" [lado]="poucos() ? 11 : 4.3" />
              <div>
                <strong>{{ p.nome }}</strong>
                <span class="de">
                  <span>{{ p.emoji }} {{ p.turma || t('tv.equipe') }}</span>
                  @if (p.idade) {
                    <em>{{ t('tv.anos', { n: p.idade }) }}</em>
                  }
                </span>
              </div>
              <b
                ><small>{{ t(p.hoje ? 'tv.hoje' : 'tv.dia') }}</small
                >{{ p.dia }}</b
              >
            </li>
          }
        </ul>
      </section>
    </ng-container>
  `,
  styleUrl: './aniversarios-tv.scss',
})
export class AniversariosTv {
  private readonly preferencias = inject(PreferenciasService).atual;
  /** Os desta página. */
  readonly pessoas = input.required<AniversarianteTv[]>();
  readonly todos = input.required<AniversarianteTv[]>();
  readonly hoje = input.required<string>();
  /** Até quatro cabem no destaque; a lista marca todos. */
  protected readonly deHoje = computed(() =>
    this.todos()
      .filter((p) => p.hoje)
      .slice(0, 4),
  );
  /** Com pouca gente, cartões grandes no lugar de uma lista com a tela vazia. */
  protected readonly poucos = computed(() => !this.deHoje().length && this.todos().length <= 4);
  protected readonly mes = computed(() =>
    new Date(`${this.hoje()}T12:00:00`).toLocaleDateString(this.preferencias().idioma, {
      month: 'long',
    }),
  );
}
