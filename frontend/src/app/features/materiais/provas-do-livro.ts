import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { SessaoService } from '../../core/sessao.service';
import { ConfirmacaoService } from '../../shared/confirmacao';
import { Etiqueta } from '../../shared/etiqueta';
import { Livro, provasDoLivro } from './modelos';
import { PdfDoLivroService } from './pdf-do-livro.service';

/** Um lugar para o PDF de cada prova, na mesma divisão do boletim deste livro. */
@Component({
  selector: 'cca-provas-do-livro',
  imports: [Etiqueta, MatButtonModule, RouterLink, TranslocoDirective],
  template: `
    <section class="cartao pilha" aria-labelledby="titulo-provas" *transloco="let t">
      <div>
        <h2 id="titulo-provas">{{ t('livros.provas_pdf') }}</h2>
        <p class="suave">
          {{
            previstas().length
              ? t('livros.provas_pdf_ajuda', { n: previstas().length })
              : t('livros.sem_provas')
          }}
        </p>
      </div>
      <ul>
        @for (p of todas(); track p) {
          @let nome = t(p.includes('-') ? 'livros.unidades_n' : 'livros.unidade_n', { n: p });
          @let pdf = provas()[p];
          <li>
            <h3>{{ nome }}</h3>
            @if (pdf) {
              <p>{{ pdf.nome }}</p>
            } @else {
              <cca-etiqueta tom="aviso">{{ t('gerador.falta_pdf') }}</cca-etiqueta>
            }
            @if (!previstas().includes(p)) {
              <cca-etiqueta tom="aviso">{{ t('livros.prova_antiga') }}</cca-etiqueta>
            }
            <div class="acoes">
              @if (pdf && podeGerar && previstas().includes(p)) {
                <a
                  mat-flat-button
                  routerLink="/gerador"
                  [queryParams]="{ livro: livro().id, prova: p }"
                  [attr.aria-label]="t('livros.prova_ver') + ': ' + nome"
                  >{{ t('livros.prova_ver') }}</a
                >
              }
              @if (podeEditar && previstas().includes(p)) {
                <button
                  mat-stroked-button
                  type="button"
                  [disabled]="ocupada() !== null"
                  [attr.aria-label]="
                    t(pdf ? 'livros.pdf_trocar' : 'livros.pdf_enviar') + ': ' + nome
                  "
                  (click)="pedir(p, arquivo)"
                >
                  {{
                    t(
                      ocupada() === p
                        ? 'anexos.enviando'
                        : pdf
                          ? 'livros.pdf_trocar'
                          : 'livros.pdf_enviar'
                    )
                  }}
                </button>
              }
              @if (podeEditar && pdf) {
                <button
                  mat-stroked-button
                  type="button"
                  [disabled]="ocupada() !== null"
                  [attr.aria-label]="t('livros.pdf_remover') + ': ' + nome"
                  (click)="remover(p)"
                >
                  {{ t('livros.pdf_remover') }}
                </button>
              }
            </div>
          </li>
        }
      </ul>
      <input
        #arquivo
        hidden
        type="file"
        accept=".pdf,application/pdf"
        [attr.aria-label]="t('livros.pdf_enviar')"
        (change)="enviar(arquivo)"
      />
      @if (podeEditar && previstas().length) {
        <p class="suave">{{ t('livros.pdf_direitos') }}</p>
      }
    </section>
  `,
  styles: `
    p,
    h3 {
      margin: 0;
      overflow-wrap: anywhere;
    }
    h3 {
      font-size: 1.0625rem;
    }
    ul {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 230px), 1fr));
      gap: 12px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    ul:empty {
      display: none;
    }
    li {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 10px;
      min-width: 0;
      padding: 14px;
      border: 1px solid var(--linha);
      border-radius: 12px;
    }
    .acoes {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: auto;
    }
  `,
})
export class ProvasDoLivro {
  private readonly servico = inject(PdfDoLivroService);
  private readonly avisos = inject(AvisosService);
  private readonly confirmacao = inject(ConfirmacaoService);
  private readonly sessao = inject(SessaoService);
  protected readonly podeEditar = this.sessao.pode('materiais:editar');
  protected readonly podeGerar = this.sessao.pode('gerador:ver');
  readonly livro = input.required<Livro>();
  protected readonly provas = linkedSignal(() => this.livro().provasPdf ?? {});
  protected readonly previstas = computed(() => provasDoLivro(this.livro().ativo));
  /** Se a divisão do boletim mudar, a prova enviada antes continua à vista para ser removida. */
  protected readonly todas = computed(() => [
    ...new Set([...this.previstas(), ...Object.keys(this.provas())]),
  ]);
  protected readonly ocupada = signal<string | null>(null);
  private pedida = '';

  protected pedir(prova: string, campo: HTMLInputElement): void {
    this.pedida = prova;
    campo.click();
  }
  protected async enviar(campo: HTMLInputElement): Promise<void> {
    const [arquivo, prova] = [campo.files?.[0], this.pedida];
    campo.value = '';
    if (!arquivo || !prova) return;
    await this.executar(prova, 'livros.pdf_salvo', async () => {
      const pdf = await this.servico.enviar(this.livro().id, arquivo, prova);
      this.provas.update((x) => ({ ...x, [prova]: pdf }));
    });
  }
  protected async remover(prova: string): Promise<void> {
    if (
      await this.confirmacao.perguntar({
        titulo: 'livros.prova_remover_titulo',
        texto: 'livros.prova_remover_texto',
        confirmar: 'livros.pdf_remover',
        dados: { n: prova },
      })
    )
      await this.executar(prova, 'livros.pdf_removido', async () => {
        await this.servico.remover(this.livro().id, prova);
        this.provas.update(({ [prova]: _, ...outras }) => outras);
      });
  }
  private async executar(prova: string, feito: string, acao: () => Promise<void>): Promise<void> {
    this.ocupada.set(prova);
    try {
      await acao();
      this.avisos.sucesso(feito);
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupada.set(null);
    }
  }
}
