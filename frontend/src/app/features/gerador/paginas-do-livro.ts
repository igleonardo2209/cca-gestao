import {
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  linkedSignal,
  output,
  resource,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { mdiCheckCircle } from '@mdi/js';
import { AvisosService } from '../../core/avisos.service';
import { SessaoService } from '../../core/sessao.service';
import { Estado } from '../../shared/estado';
import { Icone } from '../../shared/icone';
import { paginaSemMargem } from '../../shared/pagina-sem-margem';
import { PdfDoLivroService } from '../materiais/pdf-do-livro.service';
import { PdfDoLivro } from '../materiais/modelos';
import { Estante } from './estante';
import { abrirPdf, imagemDaPagina } from './leitor-pdf';
import { Miniatura } from './miniatura';
import { LivroDoGerador } from './modelos';
import { escreverPaginas, intervalo, lerPaginas, Quais } from './paginas';

/** Largura do A4 em pixels: 200 pontos por polegada, ou 150 quando são muitas folhas. */
const [NITIDA, LEVE, MUITAS] = [1654, 1240, 40];

/**
 * Escolhe e imprime páginas do PDF de um livro.
 * Os números são os impressos no livro; as folhas antes da página 1 ficam em 0, -1, -2…
 */
@Component({
  selector: 'cca-paginas-do-livro',
  imports: [
    Estado,
    Estante,
    Icone,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    Miniatura,
    RouterLink,
    TranslocoDirective,
  ],
  templateUrl: './paginas-do-livro.html',
  styleUrl: './paginas-do-livro.scss',
})
export class PaginasDoLivro {
  private readonly servico = inject(PdfDoLivroService);
  private readonly avisos = inject(AvisosService);
  protected readonly podeEnviar = inject(SessaoService).pode('materiais:editar');
  protected readonly iconeMarcada = mdiCheckCircle;
  protected readonly quais: Quais[] = ['todas', 'pares', 'impares'];

  readonly livros = input.required<LivroDoGerador[]>();
  readonly inicial = input<number | null>(null);
  readonly enviou = output<{ id: number; pdf: PdfDoLivro }>();
  protected readonly livroId = linkedSignal(() => this.inicial());
  protected readonly livro = computed(
    () => this.livros().find((l) => l.id === this.livroId()) ?? null,
  );

  protected readonly documento = resource({
    params: () => (this.livro()?.pdf ? this.livro()!.id : undefined),
    loader: async ({ params, abortSignal }) => {
      const pdf = await abrirPdf(await this.servico.abrir(params));
      abortSignal.addEventListener('abort', () => void pdf.loadingTask.destroy());
      return pdf;
    },
  });
  protected readonly pronto = computed(() =>
    this.livro()?.pdf && this.documento.hasValue() ? this.documento.value() : null,
  );
  private readonly primeira = computed(() => this.livro()?.pdf?.primeira ?? 1);
  protected readonly ultima = computed(() => (this.pronto()?.numPages ?? 0) - this.primeira() + 1);
  protected readonly todas = computed(() => intervalo(2 - this.primeira(), this.ultima()));
  protected noPdf = (n: number): number => n + this.primeira() - 1;

  protected readonly de = linkedSignal({ source: this.pronto, computation: () => 1 });
  protected readonly ate = linkedSignal(() => this.ultima());
  protected readonly intervaloValido = computed(() => {
    const [de, ate] = [this.de(), this.ate()];
    return (
      Number.isInteger(de) && Number.isInteger(ate) && de >= 1 && de <= ate && ate <= this.ultima()
    );
  });
  protected readonly marcadas = linkedSignal<unknown, ReadonlySet<number>>({
    source: this.pronto,
    computation: () => new Set(),
  });
  protected readonly texto = linkedSignal({ source: this.pronto, computation: () => '' });
  protected readonly invalido = computed(() => lerPaginas(this.texto(), this.ultima()) === null);

  /** Quantas folhas já ficaram prontas; nulo quando não está preparando. */
  protected readonly preparando = signal<number | null>(null);
  protected readonly folhas = signal<string[]>([]);

  constructor() {
    paginaSemMargem(() => false);
    inject(DestroyRef).onDestroy(() => {
      this.soltarFolhas();
      if (this.documento.hasValue()) void this.documento.value()?.loadingTask.destroy();
    });
  }

  protected marcar(quais: Quais): void {
    this.escolher(intervalo(this.de(), this.ate(), quais));
  }
  protected limpar(): void {
    this.escolher([]);
  }
  protected alternar(n: number): void {
    const antes = this.marcadas();
    this.escolher(antes.has(n) ? [...antes].filter((x) => x !== n) : [...antes, n]);
  }
  protected digitar(texto: string): void {
    this.texto.set(texto);
    const lidas = lerPaginas(texto, this.ultima());
    // As folhas do começo não têm número: só entram e saem pelo toque.
    if (lidas) this.marcadas.set(new Set([...[...this.marcadas()].filter((n) => n < 1), ...lidas]));
  }
  private escolher(paginas: number[]): void {
    this.marcadas.set(new Set(paginas));
    this.texto.set(escreverPaginas(paginas.filter((n) => n > 0)));
  }

  protected async imprimir(): Promise<void> {
    const pdf = this.pronto();
    const paginas = [...this.marcadas()].sort((a, b) => a - b);
    if (!pdf || !paginas.length || this.preparando() !== null) return;
    this.soltarFolhas();
    const largura = paginas.length > MUITAS ? LEVE : NITIDA;
    const prontas: string[] = [];
    try {
      for (const n of paginas) {
        this.preparando.set(prontas.length + 1);
        prontas.push(await imagemDaPagina(pdf, this.noPdf(n), largura, true));
        // Saiu da tela ou trocou de livro no meio.
        if (this.pronto() !== pdf) return prontas.forEach((e) => URL.revokeObjectURL(e));
      }
      this.folhas.set(prontas);
      // Sem esperar as imagens, a primeira impressão sairia em branco.
      await new Promise((r) => setTimeout(r));
      await Promise.all(
        [...document.querySelectorAll<HTMLImageElement>('.papel img')].map((i) => i.decode()),
      );
      window.print();
    } catch (e) {
      prontas.forEach((x) => URL.revokeObjectURL(x));
      this.folhas.set([]);
      this.avisos.erro(e);
    } finally {
      this.preparando.set(null);
    }
  }
  private soltarFolhas(): void {
    this.folhas().forEach((e) => URL.revokeObjectURL(e));
    this.folhas.set([]);
  }
}
