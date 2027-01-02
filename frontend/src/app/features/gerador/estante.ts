import { Component, computed, inject, input, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { TranslocoDirective } from '@jsverse/transloco';
import { mdiBookOpenPageVariant, mdiBookOutline } from '@mdi/js';
import { AvisosService } from '../../core/avisos.service';
import { SessaoService } from '../../core/sessao.service';
import { Etiqueta } from '../../shared/etiqueta';
import { Icone } from '../../shared/icone';
import { PartePdf, PdfDoLivro, provasDoLivro } from '../materiais/modelos';
import { PdfDoLivroService } from '../materiais/pdf-do-livro.service';
import { LivroDoGerador } from './modelos';

/** Um lugar para cada livro cadastrado, com ou sem PDF. */
@Component({
  selector: 'cca-estante',
  imports: [Etiqueta, Icone, MatButtonModule, TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
      @for (g of grupos(); track g.idioma) {
        <section [attr.aria-labelledby]="'estante-' + g.idioma">
          <h2 [id]="'estante-' + g.idioma">{{ g.idioma }}</h2>
          <ul>
            @for (l of g.livros; track l.id) {
              <li class="cartao">
                <cca-icone [desenho]="tem(l) ? icones.com : icones.sem" [class.sem]="!tem(l)" />
                <h3>{{ l.nome }}</h3>
                @if (tipo() === 'provas') {
                  @let total = quantas(l);
                  <cca-etiqueta [tom]="total && enviadas(l) === total ? 'sucesso' : 'aviso'">{{
                    total
                      ? t('gerador.provas_enviadas', { n: enviadas(l), total })
                      : t('gerador.livro_sem_prova')
                  }}</cca-etiqueta>
                  @if (total) {
                    @let gabaritos = enviadas(l, 'gabaritos');
                    <cca-etiqueta [tom]="gabaritos === total ? 'sucesso' : 'aviso'">{{
                      t('gerador.gabaritos_enviados', { n: gabaritos, total })
                    }}</cca-etiqueta>
                  }
                } @else {
                  <cca-etiqueta [tom]="l.pdf ? 'sucesso' : 'aviso'">{{
                    t(l.pdf ? 'gerador.com_pdf' : 'gerador.falta_pdf')
                  }}</cca-etiqueta>
                }
                @if (tipo() === 'provas' ? quantas(l) : l.pdf) {
                  @let ver = tipo() === 'provas' ? 'gerador.ver_provas' : 'gerador.ver_paginas';
                  <button
                    mat-flat-button
                    type="button"
                    [attr.aria-label]="t(ver) + ': ' + l.nome"
                    (click)="escolheu.emit(l.id)"
                  >
                    {{ t(ver) }}
                  </button>
                } @else if (podeEnviar && tipo() === 'livro') {
                  <button
                    mat-stroked-button
                    type="button"
                    [disabled]="enviando() !== null"
                    [attr.aria-label]="t('livros.pdf_enviar') + ': ' + l.nome"
                    (click)="pedir(l.id, arquivo)"
                  >
                    {{ t(enviando() === l.id ? 'anexos.enviando' : 'livros.pdf_enviar') }}
                  </button>
                }
              </li>
            }
          </ul>
        </section>
      }
      <input
        #arquivo
        hidden
        type="file"
        accept=".pdf,application/pdf"
        [attr.aria-label]="t('livros.pdf_enviar')"
        (change)="enviar(arquivo)"
      />
      @if (podeEnviar && tipo() === 'livro') {
        <p class="suave">{{ t('livros.pdf_direitos') }}</p>
      }
    </ng-container>
  `,
  styles: `
    :host {
      display: grid;
      gap: 20px;
    }
    ul {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 210px), 1fr));
      gap: 12px;
      margin: 12px 0 0;
      padding: 0;
      list-style: none;
    }
    li {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 10px;
      min-width: 0;
    }
    h2,
    h3,
    p {
      margin: 0;
    }
    h3 {
      font-size: 1.0625rem;
    }
    cca-icone {
      color: var(--primaria);
    }
    .sem {
      color: var(--suave);
    }
    button {
      width: 100%;
      margin-top: auto;
    }
  `,
})
export class Estante {
  private readonly servico = inject(PdfDoLivroService);
  private readonly avisos = inject(AvisosService);
  protected readonly podeEnviar = inject(SessaoService).pode('materiais:pdf');
  protected readonly icones = { com: mdiBookOpenPageVariant, sem: mdiBookOutline };
  readonly tipo = input<'livro' | 'provas'>('livro');
  readonly livros = input.required<LivroDoGerador[]>();
  readonly escolheu = output<number>();
  readonly enviou = output<{ id: number; prova: null; pdf: PdfDoLivro }>();
  protected readonly enviando = signal<number | null>(null);
  private pedido = 0;

  protected quantas = (l: LivroDoGerador): number => provasDoLivro(l.avaliacao).length;
  protected enviadas = (l: LivroDoGerador, parte: PartePdf = 'provas'): number =>
    provasDoLivro(l.avaliacao).filter((p) => l[parte][p]).length;
  protected tem = (l: LivroDoGerador): boolean =>
    this.tipo() === 'provas' ? this.enviadas(l) > 0 : !!l.pdf;

  protected readonly grupos = computed(() =>
    [...new Set(this.livros().map((l) => l.idioma))].map((idioma) => ({
      idioma,
      livros: this.livros().filter((l) => l.idioma === idioma),
    })),
  );

  protected pedir(id: number, campo: HTMLInputElement): void {
    this.pedido = id;
    campo.click();
  }
  protected async enviar(campo: HTMLInputElement): Promise<void> {
    const [arquivo, id] = [campo.files?.[0], this.pedido];
    campo.value = '';
    if (!arquivo || !id) return;
    this.enviando.set(id);
    try {
      this.enviou.emit({ id, prova: null, pdf: await this.servico.enviar(id, arquivo) });
      this.avisos.sucesso('livros.pdf_salvo');
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.enviando.set(null);
    }
  }
}
