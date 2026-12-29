import { Component, inject, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatMenuModule, MatMenuTrigger } from '@angular/material/menu';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { mdiBellOutline } from '@mdi/js';
import { AvisosService } from '../../core/avisos.service';
import { DataLocalPipe } from '../../shared/formatos';
import { Icone } from '../../shared/icone';
import { Notificacao } from './modelos';
import { NotificacoesService } from './notificacoes.service';
import { ICONE_AVISO, TextoAvisoPipe } from './texto-aviso';

/** Sino do topo: quantas faltam ler e as mais recentes. */
@Component({
  selector: 'cca-sino',
  imports: [
    DataLocalPipe,
    Icone,
    MatButtonModule,
    MatMenuModule,
    RouterLink,
    TextoAvisoPipe,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      <button
        mat-icon-button
        type="button"
        [matMenuTriggerFor]="painel"
        [attr.aria-label]="
          t(servico.naoLidas() ? 'notificacoes.sino_n' : 'notificacoes.sino', {
            n: servico.naoLidas(),
          })
        "
      >
        <cca-icone [desenho]="icones.sino" />
        @if (servico.naoLidas(); as n) {
          <span class="contador" aria-hidden="true">{{ n > 99 ? '99+' : n }}</span>
        }
      </button>
      <mat-menu #painel="matMenu" class="menu-avisos">
        @for (n of servico.recentes(); track n.id) {
          <button mat-menu-item (click)="abrir(n)">
            <span class="aviso">
              <cca-icone [desenho]="desenhos[n.tipo]" />
              <span
                >{{ n | textoAviso }}<small>{{ n.em | dataLocal }}</small></span
              >
            </span>
          </button>
        } @empty {
          <button mat-menu-item disabled>{{ t('notificacoes.em_dia') }}</button>
        }
        <a mat-menu-item class="todas" routerLink="/notificacoes">{{
          t('notificacoes.ver_todas')
        }}</a>
      </mat-menu>
    </ng-container>
  `,
  styles: `
    button {
      position: relative;
    }
    .contador {
      position: absolute;
      top: 4px;
      right: 2px;
      min-width: 18px;
      box-sizing: border-box;
      padding: 0 4px;
      border-radius: 9px;
      background: #cb0a20;
      color: #fff;
      font-size: 0.6875rem;
      font-weight: 700;
      line-height: 18px;
      text-align: center;
    }
  `,
})
export class Sino {
  protected readonly servico = inject(NotificacoesService);
  private readonly avisos = inject(AvisosService);
  private readonly router = inject(Router);
  protected readonly icones = { sino: mdiBellOutline };
  protected readonly desenhos = ICONE_AVISO;
  private readonly menu = viewChild(MatMenuTrigger);

  fechar(): void {
    this.menu()?.closeMenu();
  }

  protected async abrir(n: Notificacao): Promise<void> {
    void this.router.navigateByUrl(n.rota ?? '/notificacoes');
    await this.servico.marcar(n.id, true).catch((e) => this.avisos.erro(e));
  }
}
