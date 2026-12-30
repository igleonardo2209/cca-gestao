import { Component, inject, input, linkedSignal, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslocoDirective } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { ErroApi } from '../../core/erros';
import { ConfirmacaoService } from '../../shared/confirmacao';
import { Livro, MAX_PDF, MAX_PRIMEIRA } from './modelos';
import { PdfDoLivroService } from './pdf-do-livro.service';

/** O PDF do livro, que o gerador de documentos usa para imprimir páginas. */
@Component({
  selector: 'cca-pdf-do-livro',
  imports: [MatButtonModule, MatFormFieldModule, MatInputModule, TranslocoDirective],
  template: `
    <section class="cartao pilha" aria-labelledby="titulo-pdf" *transloco="let t">
      <div>
        <h2 id="titulo-pdf">{{ t('livros.pdf') }}</h2>
        <p class="suave">{{ t('livros.pdf_ajuda') }}</p>
      </div>
      @if (pdf(); as p) {
        <p>
          <strong>{{ p.nome }}</strong>
          <span class="suave"> {{ megas(p.tamanho) }} MB</span>
        </p>
        <mat-form-field appearance="outline">
          <mat-label>{{ t('livros.pdf_primeira') }}</mat-label>
          <input
            #primeira
            matInput
            type="number"
            inputmode="numeric"
            min="1"
            [value]="p.primeira"
            [disabled]="ocupado()"
            (change)="numerar(primeira)"
          />
          <mat-hint>{{ t('livros.pdf_primeira_ajuda') }}</mat-hint>
        </mat-form-field>
      } @else {
        <p>{{ t('livros.pdf_nenhum') }}</p>
      }
      <div class="acoes">
        <button mat-stroked-button type="button" [disabled]="ocupado()" (click)="arquivo.click()">
          {{ t(ocupado() ? 'anexos.enviando' : pdf() ? 'livros.pdf_trocar' : 'livros.pdf_enviar') }}
        </button>
        @if (pdf()) {
          <button mat-stroked-button type="button" [disabled]="ocupado()" (click)="remover()">
            {{ t('livros.pdf_remover') }}
          </button>
        }
        <input
          #arquivo
          hidden
          type="file"
          accept=".pdf,application/pdf"
          [attr.aria-label]="t('livros.pdf_enviar')"
          (change)="enviar(arquivo)"
        />
      </div>
      <p class="suave">{{ t('livros.pdf_direitos') }}</p>
    </section>
  `,
  styles: `
    p {
      margin: 0;
      overflow-wrap: anywhere;
    }
    mat-form-field {
      width: 100%;
      max-width: 420px;
    }
    .acoes {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
  `,
})
export class PdfDoLivroCartao {
  private readonly servico = inject(PdfDoLivroService);
  private readonly avisos = inject(AvisosService);
  private readonly confirmacao = inject(ConfirmacaoService);
  readonly livro = input.required<Livro>();
  protected readonly pdf = linkedSignal(() => this.livro().pdf ?? null);
  protected readonly ocupado = signal(false);

  protected megas = (bytes: number): string =>
    Math.max(0.1, bytes / 1024 / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1 });

  protected async enviar(campo: HTMLInputElement): Promise<void> {
    const arquivo = campo.files?.[0];
    campo.value = '';
    if (!arquivo) return;
    await this.executar(async () => {
      if (arquivo.size > MAX_PDF) throw new ErroApi({ status: 400, codigo: 'pdf_grande' });
      this.pdf.set(await this.servico.enviar(this.livro().id, arquivo));
    }, 'livros.pdf_salvo');
  }
  protected async numerar(campo: HTMLInputElement): Promise<void> {
    const n = campo.valueAsNumber;
    if (!Number.isInteger(n) || n < 1 || n > MAX_PRIMEIRA) {
      campo.value = String(this.pdf()!.primeira);
      return;
    }
    await this.executar(
      async () => this.pdf.set(await this.servico.numerar(this.livro().id, n)),
      'livros.pdf_numerado',
    );
  }
  protected async remover(): Promise<void> {
    if (
      await this.confirmacao.perguntar({
        titulo: 'livros.pdf_remover_titulo',
        texto: 'livros.pdf_remover_texto',
        confirmar: 'livros.pdf_remover',
      })
    )
      await this.executar(async () => {
        await this.servico.remover(this.livro().id);
        this.pdf.set(null);
      }, 'livros.pdf_removido');
  }
  private async executar(acao: () => Promise<void>, feito: string): Promise<void> {
    this.ocupado.set(true);
    try {
      await acao();
      this.avisos.sucesso(feito);
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupado.set(false);
    }
  }
}
