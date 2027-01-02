import { Component, DestroyRef, inject, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { Estado } from '../../shared/estado';
import { PartePdf } from '../materiais/modelos';
import { PdfDoLivroService } from '../materiais/pdf-do-livro.service';
import { abrirPdf } from './leitor-pdf';
import { Miniatura } from './miniatura';

export interface PdfNaTela {
  livroId: number;
  livro: string;
  parte: PartePdf;
  lacuna: string;
  /** Falso onde já se está na tela de imprimir. */
  imprimir: boolean;
}
const [MENOR, MAIOR, PASSO, LADO] = [100, 200, 50, 1400];

/** O PDF em tamanho de leitura, só para consultar, sem sair da tela em que se está. */
@Component({
  imports: [Estado, MatButtonModule, MatDialogModule, Miniatura, RouterLink, TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
      <h2 mat-dialog-title>
        {{ t('gerador.parte_' + d.parte) }} · {{ d.livro }} ·
        {{ t(d.lacuna.includes('-') ? 'livros.unidades_n' : 'livros.unidade_n', { n: d.lacuna }) }}
      </h2>
      <mat-dialog-content tabindex="0" role="region" [attr.aria-label]="t('gerador.paginas')">
        @if (documento.isLoading()) {
          <cca-estado tipo="carregando" />
        } @else if (documento.hasValue()) {
          @for (proporcao of documento.value().proporcoes; track $index) {
            <cca-miniatura
              role="img"
              [attr.aria-label]="t('gerador.pagina_n', { n: $index + 1 })"
              [style.aspect-ratio]="proporcao"
              [style.width.%]="zoom()"
              [pdf]="documento.value().pdf"
              [numero]="$index + 1"
              [lado]="lado"
            />
          }
        } @else {
          <cca-estado tipo="erro">
            <button mat-stroked-button type="button" (click)="documento.reload()">
              {{ t('acoes.tentar_de_novo') }}
            </button>
          </cca-estado>
        }
      </mat-dialog-content>
      <mat-dialog-actions>
        <button
          mat-stroked-button
          type="button"
          [attr.aria-label]="t('gerador.diminuir')"
          [disabled]="zoom() === menor"
          (click)="mudar(-1)"
        >
          −
        </button>
        <span class="porcento" role="status">{{ zoom() }}%</span>
        <button
          mat-stroked-button
          type="button"
          [attr.aria-label]="t('gerador.aumentar')"
          [disabled]="zoom() === maior"
          (click)="mudar(1)"
        >
          +
        </button>
        <span class="espaco"></span>
        @if (d.imprimir) {
          <a
            mat-stroked-button
            mat-dialog-close
            routerLink="/gerador"
            [queryParams]="{ livro: d.livroId, prova: d.lacuna, parte: d.parte }"
            >{{ t('gerador.ir_imprimir') }}</a
          >
        }
        <button mat-flat-button type="button" mat-dialog-close>{{ t('acoes.fechar') }}</button>
      </mat-dialog-actions>
    </ng-container>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      height: 100%;
    }
    /* O tema põe um espaço antes do título, que entorta quando ele ocupa duas linhas. */
    h2 {
      padding-block: 14px;
    }
    h2::before {
      content: none;
    }
    mat-dialog-content {
      flex: 1;
      max-height: none;
      padding-block: 12px;
      background: var(--fundo);
    }
    cca-miniatura {
      margin-bottom: 12px;
      border: 1px solid var(--linha);
    }
    mat-dialog-actions {
      gap: 8px;
    }
    mat-dialog-actions > button:not([mat-dialog-close]) {
      min-width: 44px;
      padding-inline: 12px;
    }
    @media (max-width: 767px) {
      mat-dialog-actions > * {
        padding-inline: 12px;
      }
      mat-dialog-actions {
        flex-wrap: nowrap;
        gap: 4px;
        padding-inline: 16px;
      }
      /* Sai da vista por falta de espaço, mas o leitor de tela continua anunciando. */
      .porcento {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
      }
    }
    .espaco {
      flex: 1;
    }
  `,
})
export class JanelaPdf {
  private readonly servico = inject(PdfDoLivroService);
  protected readonly d = inject<PdfNaTela>(MAT_DIALOG_DATA);
  protected readonly menor = MENOR;
  protected readonly maior = MAIOR;
  protected readonly lado = LADO;
  protected readonly zoom = signal(MENOR);
  protected readonly documento = resource({
    loader: async () => {
      const pdf = await abrirPdf(
        await this.servico.abrir(this.d.livroId, `${this.d.parte}/${this.d.lacuna}`),
      );
      if (this.fechada) void pdf.loadingTask.destroy();
      const proporcoes: string[] = [];
      for (let n = 1; n <= pdf.numPages; n++) {
        const { width, height } = (await pdf.getPage(n)).getViewport({ scale: 1 });
        proporcoes.push(`${width} / ${height}`);
      }
      return { pdf, proporcoes };
    },
  });
  private fechada = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.fechada = true;
      if (this.documento.hasValue()) void this.documento.value().pdf.loadingTask.destroy();
    });
  }
  protected mudar(sentido: 1 | -1): void {
    this.zoom.update((z) => Math.min(MAIOR, Math.max(MENOR, z + sentido * PASSO)));
  }
}
