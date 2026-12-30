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
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { mdiCheckCircle } from '@mdi/js';
import { AvisosService } from '../../core/avisos.service';
import { SessaoService } from '../../core/sessao.service';
import { Estado } from '../../shared/estado';
import { Icone } from '../../shared/icone';
import { PdfDoLivroService } from '../materiais/pdf-do-livro.service';
import { PdfDoLivro } from '../materiais/modelos';
import { Estante } from './estante';
import { abrirPdf, folhaDaPagina } from './leitor-pdf';
import { Miniatura } from './miniatura';
import { FolhaPronta, montarPdf } from './montar-pdf';
import { LivroDoGerador } from './modelos';
import { escreverPaginas, intervalo, lerPaginas, Quais } from './paginas';

/** Lado menor da página em pixels: 200 pontos por polegada, ou 150 quando são muitas folhas. */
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
  /** Endereço do último PDF montado. Some quando a escolha muda, para não imprimir o antigo. */
  protected readonly arquivo = signal('');
  protected readonly nomeDoArquivo = computed(() => `${this.livro()?.nome ?? ''}.pdf`);
  private readonly t = inject(TranslocoService);
  private fechada = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.fechada = true;
      this.soltarArquivo();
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
    this.soltarArquivo();
    this.texto.set(texto);
    const lidas = lerPaginas(texto, this.ultima());
    // As folhas do começo não têm número: só entram e saem pelo toque.
    if (lidas) this.marcadas.set(new Set([...[...this.marcadas()].filter((n) => n < 1), ...lidas]));
  }
  private escolher(paginas: number[]): void {
    this.soltarArquivo();
    this.marcadas.set(new Set(paginas));
    this.texto.set(escreverPaginas(paginas.filter((n) => n > 0)));
  }

  /** Monta um PDF só com as páginas marcadas e o abre em outra aba, para conferir e imprimir. */
  protected async imprimir(): Promise<void> {
    const pdf = this.pronto();
    const paginas = [...this.marcadas()].sort((a, b) => a - b);
    if (!pdf || !paginas.length || this.preparando() !== null) return;
    this.soltarArquivo();
    // A aba precisa nascer no clique: aberta depois da espera, o navegador a bloqueia.
    const aba = window.open('', '_blank');
    if (aba) aba.document.title = this.t.translate('gerador.montando_pdf');
    const lado = paginas.length > MUITAS ? LEVE : NITIDA;
    const prontas: FolhaPronta[] = [];
    try {
      for (const n of paginas) {
        this.preparando.set(prontas.length + 1);
        prontas.push(await folhaDaPagina(pdf, this.noPdf(n), lado));
        // Saiu da tela ou trocou de livro no meio.
        if (this.fechada || this.pronto() !== pdf) return aba?.close();
      }
      this.arquivo.set(URL.createObjectURL(montarPdf(prontas)));
      if (aba && !aba.closed) aba.location.replace(this.arquivo());
    } catch (e) {
      aba?.close();
      this.avisos.erro(e);
    } finally {
      this.preparando.set(null);
    }
  }
  private soltarArquivo(): void {
    const antigo = this.arquivo();
    this.arquivo.set('');
    // A aba do PDF ainda pode estar lendo o endereço.
    if (antigo) setTimeout(() => URL.revokeObjectURL(antigo), 60_000);
  }
}
