import { Component, inject, Injectable, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { TranslocoDirective } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { ComSenha } from './modelos';

/** A senha provisória aparece só aqui. Fechada a janela, é preciso gerar outra. */
@Component({
  imports: [MatButtonModule, MatDialogModule, TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
      <h2 mat-dialog-title>
        {{ t(tv ? 'usuarios.tv_senha_titulo' : 'usuarios.senha_titulo', { nome: d.usuario.nome }) }}
      </h2>
      <mat-dialog-content class="pilha">
        <dl class="dados">
          @if (d.usuario.usuario) {
            <div>
              <dt>{{ t('usuarios.tv_usuario') }}</dt>
              <dd>{{ d.usuario.usuario }}</dd>
            </div>
          }
          @if (d.usuario.email) {
            <div>
              <dt>{{ t('login.email') }}</dt>
              <dd>{{ d.usuario.email }}</dd>
            </div>
          }
          <div>
            <dt>{{ t(tv ? 'login.senha' : 'usuarios.senha_provisoria') }}</dt>
            <dd>
              <code>{{ d.senha }}</code>
            </dd>
          </div>
        </dl>
        <p>{{ t(tv ? 'usuarios.tv_senha_texto' : 'usuarios.senha_texto') }}</p>
        <p class="suave" role="status">{{ copia() ? t('usuarios.' + copia()) : '' }}</p>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-stroked-button type="button" (click)="copiar()">
          {{ t('usuarios.copiar') }}
        </button>
        <button mat-flat-button mat-dialog-close>{{ t('usuarios.ja_anotei') }}</button>
      </mat-dialog-actions>
    </ng-container>
  `,
  styles: `
    code {
      font-size: 1.375rem;
      font-weight: 700;
      white-space: nowrap;
      user-select: all;
    }
  `,
})
class JanelaSenha {
  protected readonly d = inject<ComSenha>(MAT_DIALOG_DATA);
  protected readonly tv = this.d.usuario.cargo === 'PAINEL';
  protected readonly copia = signal<'' | 'copiada' | 'nao_copiada'>('');

  protected async copiar(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.d.senha);
      this.copia.set('copiada');
    } catch {
      this.copia.set('nao_copiada');
    }
  }
}

@Injectable({ providedIn: 'root' })
export class SenhaProvisoria {
  private readonly janela = inject(MatDialog);

  async mostrar(d: ComSenha): Promise<void> {
    // Um toque fora não fecha: a senha não volta a aparecer.
    const ref = this.janela.open(JanelaSenha, { data: d, maxWidth: 480, disableClose: true });
    await firstValueFrom(ref.afterClosed());
  }
}
