import { Component, inject, Injectable } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { AvisosService } from '../../core/avisos.service';
import { paraErroApi } from '../../core/erros';
import { SessaoService } from '../../core/sessao.service';
import { DataLocalPipe } from '../../shared/formatos';
import { Conflito } from './modelos';

@Component({
  imports: [MatButtonModule, MatDialogModule, TranslocoDirective],
  providers: [DataLocalPipe],
  template: `
    <ng-container *transloco="let t">
      <h2 mat-dialog-title>{{ t('conflitos.titulo') }}</h2>
      <mat-dialog-content>
        <ul>
          @for (c of d.conflitos; track $index) {
            <li>{{ texto(c) }}</li>
          }
        </ul>
        <p>{{ t(d.pode ? 'conflitos.pode' : 'conflitos.nao_pode') }}</p>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-stroked-button [mat-dialog-close]="false">{{ t('conflitos.voltar') }}</button>
        @if (d.pode) {
          <button mat-flat-button [mat-dialog-close]="true">{{ t('conflitos.autorizar') }}</button>
        }
      </mat-dialog-actions>
    </ng-container>
  `,
  styles: `
    ul {
      margin: 0 0 16px;
      padding-left: 20px;
    }
  `,
})
class JanelaConflitos {
  protected readonly d = inject<{ conflitos: Conflito[]; pode: boolean }>(MAT_DIALOG_DATA);
  private readonly t = inject(TranslocoService);
  private readonly data = inject(DataLocalPipe);

  protected texto({ tipo, dados }: Conflito): string {
    return this.t.translate(`conflitos.${tipo}`, {
      ...dados,
      dia: this.t.translate(`dias.${dados['dia'] ?? 1}`).toLowerCase(),
      inicio: this.data.transform(dados['inicio'] as string),
      fim: this.data.transform(dados['fim'] as string),
    });
  }
}

/** Tenta a ação. Se houver conflito, mostra quais são e deixa a direção autorizar a exceção. */
@Injectable({ providedIn: 'root' })
export class ConflitosService {
  private readonly janela = inject(MatDialog);
  private readonly avisos = inject(AvisosService);
  private readonly sessao = inject(SessaoService);

  /** Devolve `null` se não deu certo; a pessoa já foi avisada. */
  async tentar<T>(acao: (autorizar: boolean) => Promise<T>): Promise<T | null> {
    try {
      return await acao(false);
    } catch (e) {
      const { codigo, dados } = paraErroApi(e).problema;
      if (codigo !== 'conflitos') {
        this.avisos.erro(e);
        return null;
      }
      const ref = this.janela.open(JanelaConflitos, {
        data: { conflitos: dados!['conflitos'], pode: this.sessao.pode('excecoes:autorizar') },
        maxWidth: 520,
        role: 'alertdialog',
      });
      if (!(await firstValueFrom(ref.afterClosed()))) return null;
    }
    try {
      return await acao(true);
    } catch (e) {
      this.avisos.erro(e);
      return null;
    }
  }
}
