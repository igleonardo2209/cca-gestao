import { NgTemplateOutlet } from '@angular/common';
import { Component, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { mdiEmailMarkAsUnread, mdiEmailOpen } from '@mdi/js';
import { AvisosService } from '../../core/avisos.service';
import { Icone } from '../../shared/icone';
import { QuandoPipe } from '../../shared/quando';
import { Notificacao } from './modelos';
import { NotificacoesService } from './notificacoes.service';
import { SeloAviso } from './selo-aviso';
import { TextoAvisoPipe } from './texto-aviso';

/** Notificações em blocos. Abrir marca como lida; o envelope marca ou desmarca sem abrir. */
@Component({
  selector: 'cca-lista-notificacoes',
  imports: [
    Icone,
    MatButtonModule,
    NgTemplateOutlet,
    QuandoPipe,
    RouterLink,
    SeloAviso,
    TextoAvisoPipe,
    TranslocoDirective,
  ],
  template: `
    <ul *transloco="let t">
      @for (n of itens(); track n.id) {
        <li [class.nova]="!n.lida">
          @if (n.rota; as rota) {
            <a [routerLink]="rota" (click)="marcar(n, true)"
              ><ng-container [ngTemplateOutlet]="dentro" [ngTemplateOutletContext]="{ n }"
            /></a>
          } @else {
            <div class="bloco">
              <ng-container [ngTemplateOutlet]="dentro" [ngTemplateOutletContext]="{ n }" />
            </div>
          }
          @if (!resumida()) {
            <button
              mat-icon-button
              type="button"
              [attr.aria-label]="
                t(n.lida ? 'notificacoes.marcar_nao_lida' : 'notificacoes.marcar_lida') +
                ': ' +
                (n | textoAviso)
              "
              (click)="marcar(n, !n.lida)"
            >
              <cca-icone [desenho]="n.lida ? icones.naoLida : icones.lida" />
            </button>
          }
        </li>
      }
      <ng-template #dentro let-n="n">
        <cca-selo-aviso [aviso]="n" />
        <span class="texto">
          <span class="assunto">
            @if (!n.lida) {
              <span class="so-leitor">{{ t('notificacoes.nao_lida') }}: </span>
            }
            {{ t('notificacoes.' + n.tipo) }} · {{ n.em | quando }}
          </span>
          <span class="frase">{{ n | textoAviso }}</span>
        </span>
      </ng-template>
    </ul>
  `,
  styles: `
    ul {
      display: grid;
      gap: 8px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li {
      display: flex;
      align-items: center;
      border: 1px solid var(--linha);
      border-radius: 12px;
      background: var(--superficie);
    }
    li:hover {
      border-color: var(--primaria);
    }
    .nova {
      border-color: var(--azul-selo);
      background: var(--azul-fundo);
    }
    .nova .frase {
      font-weight: 600;
    }
    a,
    .bloco {
      flex: 1;
      min-width: 0;
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px;
      border-radius: 12px;
      color: var(--texto);
      text-decoration: none;
    }
    .texto {
      flex: 1;
      min-width: 0;
      display: grid;
      gap: 2px;
      overflow-wrap: anywhere;
    }
    .assunto {
      color: var(--suave);
      font-size: 0.875rem;
    }
    button {
      flex: none;
      margin-right: 4px;
      color: var(--suave);
    }
  `,
})
export class ListaNotificacoes {
  private readonly servico = inject(NotificacoesService);
  private readonly avisos = inject(AvisosService);
  readonly itens = input.required<Notificacao[]>();
  /** No dashboard: sem o botão de marcar, porque abrir já marca. */
  readonly resumida = input(false);
  protected readonly icones = { lida: mdiEmailOpen, naoLida: mdiEmailMarkAsUnread };

  protected async marcar(n: Notificacao, lida: boolean): Promise<void> {
    if (n.lida === lida) return;
    await this.servico.marcar(n.id, lida).catch((e) => this.avisos.erro(e));
  }
}
