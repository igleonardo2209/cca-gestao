import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { SessaoService } from '../../core/sessao.service';
import { Colaborador } from './modelos';

/**
 * Logo depois de cadastrar alguém: lembra que a pessoa ainda não entra no sistema. Quem não pode dar
 * acesso fica sabendo a quem pedir.
 */
@Component({
  imports: [MatButtonModule, MatDialogModule, RouterLink, TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
      <h2 mat-dialog-title>{{ t('equipe.acesso_titulo') }}</h2>
      <mat-dialog-content>
        <p>{{ t('equipe.acesso_texto', { nome: c.nome, codigo: c.codigo }) }}</p>
        <p>{{ t(pode ? 'equipe.acesso_criar' : 'equipe.acesso_pedir') }}</p>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        @if (pode) {
          <button mat-stroked-button mat-dialog-close>{{ t('equipe.acesso_depois') }}</button>
          <a
            mat-flat-button
            routerLink="/usuarios/novo"
            [queryParams]="{ pessoa: c.id }"
            mat-dialog-close
            >{{ t('usuarios.criar') }}</a
          >
        } @else {
          <button mat-flat-button mat-dialog-close>{{ t('equipe.acesso_entendi') }}</button>
        }
      </mat-dialog-actions>
    </ng-container>
  `,
  styles: `
    p + p {
      margin-top: 12px;
    }
  `,
})
export class JanelaAcesso {
  protected readonly c = inject<Colaborador>(MAT_DIALOG_DATA);
  protected readonly pode = inject(SessaoService).pode('usuarios:ver');
}
