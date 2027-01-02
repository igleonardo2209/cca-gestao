import { Component, computed, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { TranslocoDirective } from '@jsverse/transloco';
import { mdiChevronDown, mdiChevronUp } from '@mdi/js';
import { Icone } from './icone';

/** Uma lista cortada no limite, que abre no "Ver mais". Filtro e ordem valem para a lista toda. */
export class Recorte<T> {
  readonly aberto = signal(false);
  /** Quantos ficam escondidos quando está fechado. */
  readonly sobra = computed(() => Math.max(0, this.todos().length - this.limite()));
  readonly visiveis = computed(() =>
    this.aberto() ? this.todos() : this.todos().slice(0, this.limite()),
  );
  constructor(
    private readonly todos: () => T[],
    private readonly limite: () => number,
  ) {}
}

/** Abre e fecha o resto de um cartão comprido do dashboard. Só aparece quando sobra algo. */
@Component({
  selector: 'cca-ver-mais',
  imports: [Icone, MatButtonModule, TranslocoDirective],
  template: `
    @if (de().sobra(); as n) {
      <button
        mat-stroked-button
        type="button"
        *transloco="let t"
        [attr.aria-expanded]="de().aberto()"
        (click)="alternar()"
      >
        <span class="rotulo"
          >{{ de().aberto() ? t('grafico.ver_menos') : t(rotulo(), { n })
          }}<span class="so-leitor">: {{ titulo() }}</span
          ><cca-icone [desenho]="de().aberto() ? setas.fechar : setas.abrir"
        /></span>
      </button>
    }
  `,
  styles: `
    :host {
      justify-self: center;
    }
    :host(:empty) {
      display: none;
    }
    .rotulo {
      display: flex;
      gap: 4px;
      align-items: center;
    }
  `,
})
export class VerMais {
  readonly de = input.required<Pick<Recorte<unknown>, 'aberto' | 'sobra'>>();
  /** De que cartão é, para quem usa leitor de tela. */
  readonly titulo = input.required<string>();
  /** O que abre, quando há mais de um botão por perto. */
  readonly rotulo = input('grafico.ver_mais');
  /** O que abre e fecha. */
  readonly alvo = input.required<HTMLElement>();
  protected readonly setas = { abrir: mdiChevronDown, fechar: mdiChevronUp };

  protected alternar(): void {
    const { aberto } = this.de();
    aberto.update((a) => !a);
    // Ao fechar uma lista longa, a página encolhe: o cartão continua à vista.
    if (!aberto()) requestAnimationFrame(() => this.alvo().scrollIntoView({ block: 'nearest' }));
  }
}
