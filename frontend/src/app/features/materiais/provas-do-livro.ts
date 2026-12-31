import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { SessaoService } from '../../core/sessao.service';
import { ConfirmacaoService } from '../../shared/confirmacao';
import { Etiqueta } from '../../shared/etiqueta';
import { VerPdf } from '../gerador/ver-pdf';
import { LugarDoPdf, Livro, PartePdf, PARTES_PDF, Provas, provasDoLivro } from './modelos';
import { PdfDoLivroService } from './pdf-do-livro.service';

/** Um lugar para o PDF de cada prova e outro para o gabarito dela, na mesma divisão do boletim deste livro. */
@Component({
  selector: 'cca-provas-do-livro',
  imports: [Etiqueta, MatButtonModule, RouterLink, TranslocoDirective, VerPdf],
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
          <li>
            <h3>{{ nome }}</h3>
            @if (!previstas().includes(p)) {
              <cca-etiqueta tom="aviso">{{ t('livros.prova_antiga') }}</cca-etiqueta>
            }
            <div class="partes">
              @for (parte of partes; track parte) {
                @let pdf = enviados()[parte][p];
                @let qual =
                  ': ' + (parte === 'gabaritos' ? t('gerador.parte_gabaritos') + ', ' : '') + nome;
                <div class="parte">
                  <div class="topo">
                    <h4>{{ t('gerador.parte_' + parte) }}</h4>
                    @if (!pdf) {
                      <cca-etiqueta tom="aviso">{{ t('gerador.falta_pdf') }}</cca-etiqueta>
                    }
                  </div>
                  @if (pdf) {
                    <p class="suave">{{ pdf.nome }}</p>
                  }
                  <div class="acoes">
                    @if (pdf && previstas().includes(p)) {
                      @if (parte === 'gabaritos') {
                        <cca-ver-pdf
                          class="inteiro"
                          [livroId]="livro().id"
                          [livro]="livro().nome"
                          [lacuna]="p"
                          [destaque]="true"
                        />
                      } @else if (podeGerar) {
                        <a
                          mat-flat-button
                          class="inteiro"
                          routerLink="/gerador"
                          [queryParams]="{ livro: livro().id, prova: p }"
                          [attr.aria-label]="t('livros.prova_ver') + qual"
                          >{{ t('livros.prova_ver') }}</a
                        >
                      }
                    }
                    @if (podeEditar && previstas().includes(p)) {
                      <button
                        mat-stroked-button
                        type="button"
                        [disabled]="ocupada() !== null"
                        [class.inteiro]="!pdf"
                        [attr.aria-label]="
                          t(pdf ? 'livros.pdf_trocar' : 'livros.pdf_enviar') + qual
                        "
                        (click)="pedir(parte, p, arquivo)"
                      >
                        {{
                          t(
                            ocupada() === parte + '/' + p
                              ? 'anexos.enviando'
                              : pdf
                                ? 'livros.pdf_trocar_curto'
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
                        [attr.aria-label]="t('livros.pdf_remover') + qual"
                        (click)="remover(parte, p)"
                      >
                        {{ t('livros.pdf_remover_curto') }}
                      </button>
                    }
                  </div>
                </div>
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
    h3,
    h4 {
      margin: 0;
      overflow-wrap: anywhere;
    }
    h3 {
      font-size: 1.0625rem;
    }
    ul {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 440px), 1fr));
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
    .partes {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 180px), 1fr));
      gap: 14px;
      width: 100%;
    }
    .parte {
      display: flex;
      flex-direction: column;
      gap: 8px;
      min-width: 0;
      padding: 12px;
      border-radius: 10px;
      background: var(--fundo);
    }
    .parte p {
      font-size: 0.875rem;
    }
    .topo {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 4px 8px;
      min-height: 28px;
    }
    /* Ver ocupa a linha; trocar e remover dividem a de baixo em partes iguais. */
    .acoes {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
      margin-top: auto;
    }
    .acoes > * {
      min-width: 0;
      padding-inline: 8px;
    }
    .acoes > cca-ver-pdf {
      padding: 0;
    }
    .inteiro {
      grid-column: 1 / -1;
    }
  `,
})
export class ProvasDoLivro {
  private readonly servico = inject(PdfDoLivroService);
  private readonly avisos = inject(AvisosService);
  private readonly confirmacao = inject(ConfirmacaoService);
  private readonly sessao = inject(SessaoService);
  protected readonly podeEditar = this.sessao.pode('materiais:pdf');
  protected readonly podeGerar = this.sessao.pode('gerador:ver');
  readonly livro = input.required<Livro>();
  protected readonly partes = PARTES_PDF;
  protected readonly enviados = linkedSignal<Record<PartePdf, Provas>>(() => ({
    provas: this.livro().provasPdf ?? {},
    gabaritos: this.livro().gabaritosPdf ?? {},
  }));
  protected readonly previstas = computed(() => provasDoLivro(this.livro().ativo));
  /** Se a divisão do boletim mudar, o que foi enviado antes continua à vista para ser removido. */
  protected readonly todas = computed(() => [
    ...new Set([
      ...this.previstas(),
      ...PARTES_PDF.flatMap((parte) => Object.keys(this.enviados()[parte])),
    ]),
  ]);
  protected readonly ocupada = signal<LugarDoPdf>(null);
  private pedida: [PartePdf, string] | null = null;

  protected pedir(parte: PartePdf, lacuna: string, campo: HTMLInputElement): void {
    this.pedida = [parte, lacuna];
    campo.click();
  }
  protected async enviar(campo: HTMLInputElement): Promise<void> {
    const [arquivo, pedida] = [campo.files?.[0], this.pedida];
    campo.value = '';
    if (!arquivo || !pedida) return;
    const [parte, lacuna] = pedida;
    await this.executar(`${parte}/${lacuna}`, 'livros.pdf_salvo', async (lugar) => {
      const pdf = await this.servico.enviar(this.livro().id, arquivo, lugar);
      this.enviados.update((x) => ({ ...x, [parte]: { ...x[parte], [lacuna]: pdf } }));
    });
  }
  protected async remover(parte: PartePdf, lacuna: string): Promise<void> {
    const texto = parte === 'provas' ? 'prova' : 'gabarito';
    if (
      await this.confirmacao.perguntar({
        titulo: `livros.${texto}_remover_titulo`,
        texto: `livros.${texto}_remover_texto`,
        confirmar: 'livros.pdf_remover',
        dados: { n: lacuna },
      })
    )
      await this.executar(`${parte}/${lacuna}`, 'livros.pdf_removido', async (lugar) => {
        await this.servico.remover(this.livro().id, lugar);
        this.enviados.update((x) => {
          const { [lacuna]: _, ...outras } = x[parte];
          return { ...x, [parte]: outras };
        });
      });
  }
  private async executar(
    lugar: LugarDoPdf,
    feito: string,
    acao: (lugar: LugarDoPdf) => Promise<void>,
  ): Promise<void> {
    this.ocupada.set(lugar);
    try {
      await acao(lugar);
      this.avisos.sucesso(feito);
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupada.set(null);
    }
  }
}
