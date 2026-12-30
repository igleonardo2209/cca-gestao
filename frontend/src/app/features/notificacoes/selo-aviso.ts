import { Component, computed, input } from '@angular/core';
import { mdiAlert } from '@mdi/js';
import { Icone } from '../../shared/icone';
import { Notificacao, TipoAviso, urgente } from './modelos';
import { ICONE_AVISO } from './texto-aviso';

const TOM: Partial<Record<TipoAviso, string>> = {
  ACADEMICO: 'vermelho',
  EVENTO: 'roxo',
  HORARIO: 'laranja',
  SUBSTITUICAO: 'laranja',
};

/** Ícone do assunto, sempre na mesma cor, para reconhecer sem ler. */
@Component({
  selector: 'cca-selo-aviso',
  imports: [Icone],
  template: `<cca-icone [desenho]="desenho()" />`,
  host: { '[class]': 'tom()' },
  styles: `
    :host {
      flex: none;
      display: grid;
      place-items: center;
      width: 40px;
      height: 40px;
      border-radius: 50%;
      background: var(--azul-selo);
      color: var(--azul);
    }
    :host(.vermelho) {
      background: var(--vermelho-selo);
      color: var(--vermelho);
    }
    :host(.roxo) {
      background: var(--roxo-selo);
      color: var(--roxo);
    }
    :host(.laranja) {
      background: var(--laranja-selo);
      color: var(--laranja);
    }
  `,
})
export class SeloAviso {
  readonly aviso = input.required<Notificacao>();
  private readonly urgente = computed(() => urgente(this.aviso()));
  protected readonly desenho = computed(() =>
    this.urgente() ? mdiAlert : ICONE_AVISO[this.aviso().tipo],
  );
  protected readonly tom = computed(() =>
    this.urgente() ? 'vermelho' : (TOM[this.aviso().tipo] ?? 'azul'),
  );
}
