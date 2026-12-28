import { Component, computed, inject, input } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { hojeIso } from '../../shared/formatos';

/** Data em formato de folhinha de calendário. */
@Component({
  selector: 'cca-dia',
  template: `<small>{{ semana() }}</small> <strong>{{ numero() }}</strong>
    <small>{{ mes() }}</small>`,
  host: { '[class.hoje]': 'hoje()' },
  styles: `
    :host {
      display: grid;
      justify-items: center;
      flex: none;
      width: 56px;
      box-sizing: border-box;
      padding: 8px 4px;
      border-radius: 12px;
      background: var(--realce);
      color: var(--texto);
      line-height: 1.2;
    }
    :host(.hoje) {
      background: var(--primaria);
      color: var(--sobre-primaria);
    }
    small {
      font-size: 0.75rem;
      font-weight: 500;
    }
    strong {
      font-size: 1.25rem;
      font-variant-numeric: tabular-nums;
    }
  `,
})
export class Dia {
  private readonly t = inject(TranslocoService);
  readonly data = input.required<string>();
  protected readonly hoje = computed(() => this.data() === hojeIso());
  protected readonly numero = computed(() => Number(this.data().slice(8)));
  protected readonly mes = computed(() => this.parte({ month: 'short' }));
  protected readonly semana = computed(() =>
    this.hoje() ? this.t.translate('frequencia.hoje') : this.parte({ weekday: 'short' }),
  );

  private parte(opcoes: Intl.DateTimeFormatOptions): string {
    const texto = new Date(`${this.data()}T00:00:00Z`)
      .toLocaleDateString(this.t.getActiveLang(), { ...opcoes, timeZone: 'UTC' })
      .replace('.', '');
    return texto.charAt(0).toUpperCase() + texto.slice(1);
  }
}
