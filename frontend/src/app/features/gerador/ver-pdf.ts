import { Component, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { TranslocoDirective } from '@jsverse/transloco';
import { SessaoService } from '../../core/sessao.service';
import { PartePdf } from '../materiais/modelos';
import { JanelaPdf, PdfNaTela } from './janela-pdf';

/** Botão que abre a prova ou o gabarito só para ver, na própria tela. */
@Component({
  selector: 'cca-ver-pdf',
  imports: [MatButtonModule, TranslocoDirective],
  template: `
    @if (pode) {
      <button
        *transloco="let t"
        mat-stroked-button
        type="button"
        [attr.aria-label]="
          t('gerador.abrir_' + parte()) +
          ': ' +
          t(lacuna().includes('-') ? 'livros.unidades_n' : 'livros.unidade_n', { n: lacuna() })
        "
        (click)="abrir()"
      >
        {{ t('gerador.abrir_' + parte()) }}
      </button>
    }
  `,
})
export class VerPdf {
  private readonly janela = inject(MatDialog);
  protected readonly pode = inject(SessaoService).pode('gerador:ver');
  readonly livroId = input.required<number>();
  readonly livro = input.required<string>();
  readonly parte = input<PartePdf>('gabaritos');
  readonly lacuna = input.required<string>();
  readonly imprimir = input(true);

  protected abrir(): void {
    this.janela.open<JanelaPdf, PdfNaTela>(JanelaPdf, {
      data: {
        livroId: this.livroId(),
        livro: this.livro(),
        parte: this.parte(),
        lacuna: this.lacuna(),
        imprimir: this.imprimir(),
      },
      width: '960px',
      maxWidth: '96vw',
      height: '94dvh',
      maxHeight: '94dvh',
    });
  }
}
