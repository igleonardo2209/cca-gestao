import { Component, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { mdiAlert, mdiChevronRight, mdiEmailMarkAsUnread, mdiEmailOpen } from '@mdi/js';
import { NgTemplateOutlet } from '@angular/common';
import { Etiqueta } from '../../shared/etiqueta';
import { AvisosService } from '../../core/avisos.service';
import { DataLocalPipe } from '../../shared/formatos';
import { Icone } from '../../shared/icone';
import { Notificacao } from './modelos';
import { NotificacoesService } from './notificacoes.service';
import { ICONE_AVISO, TextoAvisoPipe } from './texto-aviso';

/** Notificações em blocos. Abrir marca como lida; o envelope marca ou desmarca sem abrir. */
@Component({
  selector: 'cca-lista-notificacoes',
  imports: [
    DataLocalPipe,
    Etiqueta,
    Icone,
    MatButtonModule,
    NgTemplateOutlet,
    RouterLink,
    TextoAvisoPipe,
    TranslocoDirective,
  ],
  template: `
    <ul *transloco="let t">
      @for (n of itens(); track n.id) {
        <li [class.nova]="!n.lida" [class.grave]="grave(n)">
          @if (n.rota; as rota) {
            <a [routerLink]="rota" (click)="marcar(n, true)"
              ><ng-container [ngTemplateOutlet]="dentro" [ngTemplateOutletContext]="{ n }" />
              <cca-icone class="seta" [desenho]="icones.seta"
            /></a>
          } @else {
            <div>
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
        <cca-icone class="tipo" [desenho]="desenho(n)" />
        <span class="texto">
          @if (!n.lida) {
            <span class="so-leitor">{{ t('notificacoes.nao_lida') }}: </span>
          }
          <span class="frase">{{ n | textoAviso }}</span>
          <span class="suave">{{ n.em | dataLocal }}</span>
        </span>
        @if (n.texto === 'COMUNICADO_URGENTE') {
          <cca-etiqueta tom="erro">{{ t('comunicados.URGENTE') }}</cca-etiqueta>
        }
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
      gap: 4px;
      padding-right: 4px;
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
    .nova.grave {
      border-color: var(--vermelho-selo);
      background: var(--vermelho-fundo);
    }
    .grave .tipo {
      color: var(--vermelho);
    }
    .nova .frase {
      font-weight: 600;
    }
    a,
    div {
      flex: 1;
      min-width: 0;
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 8px 10px 14px;
      border-radius: 12px;
      color: var(--texto);
      text-decoration: none;
    }
    .texto {
      flex: 1;
      min-width: 0;
      display: grid;
      overflow-wrap: anywhere;
    }
    li .tipo {
      width: 1.75rem;
      height: 1.75rem;
    }
    .tipo {
      color: var(--primaria);
    }
    .seta,
    button {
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
  protected readonly grave = (n: Notificacao) =>
    n.texto === 'COMUNICADO_URGENTE' || n.tipo === 'ACADEMICO';
  protected readonly icones = {
    seta: mdiChevronRight,
    lida: mdiEmailOpen,
    naoLida: mdiEmailMarkAsUnread,
  };
  protected readonly desenho = (n: Notificacao) =>
    n.texto === 'COMUNICADO_URGENTE' ? mdiAlert : ICONE_AVISO[n.tipo];

  protected async marcar(n: Notificacao, lida: boolean): Promise<void> {
    if (n.lida === lida) return;
    await this.servico.marcar(n.id, lida).catch((e) => this.avisos.erro(e));
  }
}
