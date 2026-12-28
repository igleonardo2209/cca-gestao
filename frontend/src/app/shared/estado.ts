import { Component, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import {
  mdiAlertCircleOutline,
  mdiInboxOutline,
  mdiLockOutline,
  mdiMapMarkerQuestionOutline,
} from '@mdi/js';
import { CabecalhoPagina } from './cabecalho-pagina';
import { Icone } from './icone';

export type TipoEstado = 'carregando' | 'vazio' | 'erro' | 'sem_permissao' | 'nao_encontrado';
const ICONES: Record<string, string> = {
  vazio: mdiInboxOutline,
  erro: mdiAlertCircleOutline,
  sem_permissao: mdiLockOutline,
  nao_encontrado: mdiMapMarkerQuestionOutline,
};

/** Carregando, vazio, erro, sem permissão ou não encontrado. Ações (como "tentar de novo") vão no conteúdo. */
@Component({
  selector: 'cca-estado',
  imports: [Icone, MatProgressSpinnerModule, TranslocoDirective],
  template: `
    <div *transloco="let t" [attr.role]="tipo() === 'erro' ? 'alert' : 'status'">
      @if (tipo() === 'carregando') {
        <mat-spinner diameter="36" [attr.aria-label]="t('estados.carregando')" />
      } @else {
        <cca-icone [desenho]="icones[tipo()]" />
      }
      <p>{{ mensagem() || t('estados.' + tipo()) }}</p>
      <ng-content />
    </div>
  `,
  styles: `
    div {
      display: grid;
      justify-items: center;
      gap: 12px;
      padding: 48px 16px;
      text-align: center;
      color: var(--suave);
    }
    p {
      max-width: 50ch;
    }
    cca-icone {
      width: 2.5rem;
      height: 2.5rem;
    }
  `,
})
export class Estado {
  readonly tipo = input.required<TipoEstado>();
  readonly mensagem = input('');
  protected readonly icones = ICONES;
}

@Component({
  imports: [CabecalhoPagina, Estado, MatButtonModule, RouterLink, TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
      <cca-cabecalho-pagina [titulo]="t('estados.titulo_' + tipo())" />
      <cca-estado [tipo]="tipo()"
        ><a mat-flat-button routerLink="/">{{ t('acoes.ir_inicio') }}</a></cca-estado
      >
    </ng-container>
  `,
})
export class PaginaEstado {
  readonly tipo = input.required<TipoEstado>();
}
