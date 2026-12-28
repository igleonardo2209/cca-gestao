import { Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { TranslocoDirective } from '@jsverse/transloco';
import { mdiCellphone, mdiMonitor } from '@mdi/js';
import { Etiqueta } from '../../shared/etiqueta';
import { DataLocalPipe } from '../../shared/formatos';
import { Icone } from '../../shared/icone';
import { SessaoAberta } from './modelos';

/** Aparelhos com o sistema aberto, de uma pessoa ou de todas. */
@Component({
  selector: 'cca-lista-sessoes',
  imports: [DataLocalPipe, Etiqueta, Icone, MatButtonModule, TranslocoDirective],
  template: `
    <ul class="linhas" *transloco="let t">
      @for (s of sessoes(); track s.id) {
        <li>
          <cca-icone [desenho]="icone(s)" />
          <div class="texto">
            <strong>{{ comNome() ? s.nome : s.aparelho }}</strong>
            @if (comNome()) {
              <span class="suave">{{ t('cargos.' + s.cargo) }} · {{ s.aparelho }}</span>
            }
            <span class="suave"
              >{{ t('seguranca.desde') }} {{ s.inicio | dataLocal }} ·
              {{ t('seguranca.ultimo_uso') }}: {{ s.ultimo | dataLocal }}</span
            >
          </div>
          @if (s.atual) {
            <cca-etiqueta tom="sucesso">{{ t('seguranca.este_aparelho') }}</cca-etiqueta>
          } @else {
            <button
              mat-stroked-button
              type="button"
              [disabled]="ocupado()"
              [attr.aria-label]="t('seguranca.encerrar') + ': ' + s.nome + ', ' + s.aparelho"
              (click)="encerrar.emit(s)"
            >
              {{ t('seguranca.encerrar') }}
            </button>
          }
        </li>
      }
    </ul>
  `,
  styles: `
    li {
      display: flex;
      flex-wrap: wrap;
      gap: 8px 12px;
      align-items: center;
      padding: 12px 0;
    }
    .texto {
      flex: 1 1 200px;
    }
  `,
})
export class ListaSessoes {
  readonly sessoes = input.required<SessaoAberta[]>();
  readonly comNome = input(false);
  readonly ocupado = input(false);
  readonly encerrar = output<SessaoAberta>();
  protected readonly icone = (s: SessaoAberta) =>
    /iPhone|Android/.test(s.aparelho) ? mdiCellphone : mdiMonitor;
}
