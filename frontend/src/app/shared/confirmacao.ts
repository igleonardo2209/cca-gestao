import { Component, inject, Injectable } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { TranslocoDirective } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';

export interface Pergunta {
  /** Chaves de tradução. `confirmar` é o verbo da ação, nunca só "OK". */
  titulo: string;
  texto: string;
  confirmar: string;
  dados?: Record<string, unknown>;
}

@Component({
  imports: [MatButtonModule, MatDialogModule, TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
      <h2 mat-dialog-title>{{ t(p.titulo, p.dados) }}</h2>
      <mat-dialog-content>{{ t(p.texto, p.dados) }}</mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-stroked-button [mat-dialog-close]="false">{{ t('acoes.cancelar') }}</button>
        <button mat-flat-button [mat-dialog-close]="true">{{ t(p.confirmar) }}</button>
      </mat-dialog-actions>
    </ng-container>
  `,
})
class JanelaConfirmacao {
  protected readonly p = inject<Pergunta>(MAT_DIALOG_DATA);
}

@Injectable({ providedIn: 'root' })
export class ConfirmacaoService {
  private readonly janela = inject(MatDialog);

  async perguntar(p: Pergunta): Promise<boolean> {
    const ref = this.janela.open(JanelaConfirmacao, {
      data: p,
      maxWidth: 480,
      role: 'alertdialog',
    });
    return (await firstValueFrom(ref.afterClosed())) === true;
  }
}
