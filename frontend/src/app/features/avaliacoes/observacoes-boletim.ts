import { Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { TranslocoDirective } from '@jsverse/transloco';
import { DataLocalPipe } from '../../shared/formatos';
import { Boletim } from './modelos';

/** As observações dentro da folha do boletim. O botão de remover não sai no papel. */
@Component({
  selector: 'cca-observacoes-boletim',
  imports: [DataLocalPipe, MatButtonModule, TranslocoDirective],
  template: `
    <section *transloco="let t; lang: idioma()">
      <h2>{{ t('boletim.observacoes') }}</h2>
      <ul class="itens">
        @for (o of observacoes(); track o.id) {
          <li>
            <span>
              {{ o.texto }}
              <span class="autor">{{ o.por }} · {{ o.em | dataLocal }}</span>
            </span>
            @if (o.podeRemover) {
              <button
                mat-stroked-button
                type="button"
                class="nao-imprime"
                [disabled]="ocupado()"
                (click)="remover.emit(o.id)"
                [attr.aria-label]="t('boletim.remover') + ': ' + o.texto"
              >
                {{ t('boletim.remover') }}
              </button>
            }
          </li>
        }
      </ul>
    </section>
  `,
  styleUrl: './observacoes-boletim.scss',
})
export class ObservacoesBoletim {
  readonly observacoes = input.required<Boletim['observacoes']>();
  readonly ocupado = input(false);
  /** Vazio segue o idioma da tela. */
  readonly idioma = input<string>();
  readonly remover = output<number>();
}
