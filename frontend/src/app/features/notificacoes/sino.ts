import { Component, inject, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatMenuModule, MatMenuTrigger } from '@angular/material/menu';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { mdiBellOutline } from '@mdi/js';
import { AvisosService } from '../../core/avisos.service';
import { Icone } from '../../shared/icone';
import { QuandoPipe } from '../../shared/quando';
import { Notificacao } from './modelos';
import { NotificacoesService } from './notificacoes.service';
import { SeloAviso } from './selo-aviso';
import { TextoAvisoPipe } from './texto-aviso';

/** Sino do topo: as não lidas em destaque e, sem destaque, as últimas já lidas. */
@Component({
  selector: 'cca-sino',
  imports: [
    Icone,
    MatButtonModule,
    MatMenuModule,
    QuandoPipe,
    RouterLink,
    SeloAviso,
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
        <div class="titulo-avisos">
          {{ t('notificacoes.titulo') }}
          @if (servico.naoLidas(); as n) {
            <span class="quantas">{{ t('notificacoes.nao_lidas') }}: {{ n }}</span>
          }
        </div>
        @for (n of servico.noSino(); track n.id) {
          <button mat-menu-item [class.nova]="!n.lida" (click)="abrir(n)">
            <span class="aviso">
              <cca-selo-aviso [aviso]="n" />
              <span class="texto">
                @if (!n.lida) {
                  <span class="so-leitor">{{ t('notificacoes.nao_lida') }}: </span>
                }
                <small>{{ t('notificacoes.' + n.tipo) }} · {{ n.em | quando }}</small>
                {{ n | textoAviso }}</span
              >
              @if (!n.lida) {
                <span class="ponto" aria-hidden="true"></span>
              }
            </span>
          </button>
        } @empty {
          <button mat-menu-item disabled>{{ t('notificacoes.em_dia') }}</button>
        }
        @if (servico.naoLidas()) {
          <button mat-menu-item class="fim" (click)="todasLidas()">
            {{ t('notificacoes.marcar_todas') }}
          </button>
        }
        <a mat-menu-item class="fim" routerLink="/notificacoes">{{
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
  private readonly menu = viewChild(MatMenuTrigger);

  fechar(): void {
    this.menu()?.closeMenu();
  }

  protected async todasLidas(): Promise<void> {
    await this.servico.marcarTodas().catch((e) => this.avisos.erro(e));
  }
  protected async abrir(n: Notificacao): Promise<void> {
    void this.router.navigateByUrl(n.rota ?? '/notificacoes');
    await this.servico.marcar(n.id, true).catch((e) => this.avisos.erro(e));
  }
}
