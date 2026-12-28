import { Component, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { mdiChevronRight, mdiEmailMarkAsUnread, mdiEmailOpen } from '@mdi/js';
import { NgTemplateOutlet } from '@angular/common';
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
        <li [class.nova]="!n.lida">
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
    }
    li:hover {
      border-color: var(--primaria);
    }
    .nova {
      border-left: 4px solid var(--primaria);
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
      padding: 12px 4px 12px 12px;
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
  protected readonly icones = {
    seta: mdiChevronRight,
    lida: mdiEmailOpen,
    naoLida: mdiEmailMarkAsUnread,
  };
  protected readonly desenho = (n: Notificacao) => ICONE_AVISO[n.tipo];

  protected async marcar(n: Notificacao, lida: boolean): Promise<void> {
    if (n.lida === lida) return;
    await this.servico.marcar(n.id, lida).catch((e) => this.avisos.erro(e));
  }
}
