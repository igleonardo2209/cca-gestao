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
import { PdfDoLivro, provasDoLivro } from '../materiais/modelos';
import { Estante } from './estante';
import { abrirPdf, folhaDaPagina } from './leitor-pdf';
import { Miniatura } from './miniatura';
import { FolhaPronta, montarPdf } from './montar-pdf';
import { LivroDoGerador } from './modelos';
import { escreverPaginas, intervalo, lerPaginas, Quais } from './paginas';

/** O próprio livro ou as provas dele. */
export type TipoEnviado = 'livro' | 'provas';
export interface PdfRecebido {
  id: number;
  prova: string | null;
  pdf: PdfDoLivro;
}

/** Lado menor da página em pixels: 200 pontos por polegada, ou 150 quando são muitas folhas. */
const [NITIDA, LEVE, MUITAS] = [1654, 1240, 40];

/**
 * Escolhe e imprime páginas do PDF de um livro ou de uma prova dele.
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
  /** Quem envia os PDFs é quem imprime; os outros podem pedir. */
  protected readonly podePedir = !this.podeEnviar && inject(SessaoService).pode('solicitacoes:ver');
  protected readonly iconeMarcada = mdiCheckCircle;
  protected readonly quais: Quais[] = ['todas', 'pares', 'impares'];

  readonly tipo = input<TipoEnviado>('livro');
  readonly provaInicial = input<string | null>(null);
  readonly paginasIniciais = input('');
  readonly livros = input.required<LivroDoGerador[]>();
  readonly inicial = input<number | null>(null);
  readonly enviou = output<PdfRecebido>();
  protected readonly livroId = linkedSignal(() => this.inicial());
  protected readonly livro = computed(
    () => this.livros().find((l) => l.id === this.livroId()) ?? null,
  );
  /** Uma por lacuna do boletim deste livro. */
  protected readonly provas = computed(() =>
    this.tipo() === 'provas' ? provasDoLivro(this.livro()?.avaliacao ?? null) : [],
  );
  /** Continua na unidade escolhida quando a lista de livros se atualiza, como depois de um envio. */
  protected readonly prova = linkedSignal<
    { livro: number | null; provas: string[] },
    string | null
  >({
    source: () => ({ livro: this.livroId(), provas: this.provas() }),
    computation: ({ livro, provas }, antes) => {
      const inicial = livro === this.inicial() ? this.provaInicial() : null;
      const quer = antes?.source.livro === livro && antes.value ? antes.value : inicial;
      return provas.find((p) => p === quer) ?? null;
    },
  });
  protected readonly ficha = computed(() => {
    const [livro, prova] = [this.livro(), this.prova()];
    if (this.tipo() === 'livro') return livro?.pdf ?? null;
    return (prova && livro?.provas[prova]) || null;
  });
  protected readonly enviando = signal(false);

  protected readonly documento = resource({
    // Texto, e não objeto: um objeto novo a cada leitura recarregaria o arquivo.
    params: () => (this.ficha() ? `${this.livro()!.id}/${this.prova() ?? ''}` : undefined),
    loader: async ({ params, abortSignal }) => {
      const [id, prova] = params.split('/');
      const pdf = await abrirPdf(await this.servico.abrir(Number(id), prova));
      abortSignal.addEventListener('abort', () => void pdf.loadingTask.destroy());
      return pdf;
    },
  });
  protected readonly pronto = computed(() =>
    this.ficha() && this.documento.hasValue() ? this.documento.value() : null,
  );
  private readonly primeira = computed(() => this.ficha()?.primeira ?? 1);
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
  /** Prova costuma sair inteira; do livro, só o que se escolher. */
  private deInicio = (): number[] => {
    if (this.tipo() === 'provas') return intervalo(1, this.ultima());
    const pedidas = this.livroId() === this.inicial() ? this.paginasIniciais() : '';
    return lerPaginas(pedidas, this.ultima()) ?? [];
  };
  protected readonly marcadas = linkedSignal<unknown, ReadonlySet<number>>({
    source: this.pronto,
    computation: () => new Set(this.deInicio()),
  });
  protected readonly texto = linkedSignal({
    source: this.pronto,
    computation: () => escreverPaginas(this.deInicio()),
  });
  protected readonly invalido = computed(() => lerPaginas(this.texto(), this.ultima()) === null);

  /** Quantas folhas já ficaram prontas; nulo quando não está preparando. */
  protected readonly preparando = signal<number | null>(null);
  /** Endereço do último PDF montado. Some quando a escolha muda, para não imprimir o antigo. */
  protected readonly arquivo = signal('');
  protected readonly nomeDoArquivo = computed(
    () => `${[this.livro()?.nome, this.prova()].filter(Boolean).join(' - ')}.pdf`,
  );
  private readonly t = inject(TranslocoService);
  private fechada = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.fechada = true;
      this.soltarArquivo();
      if (this.documento.hasValue()) void this.documento.value()?.loadingTask.destroy();
    });
  }

  protected readonly pedido = computed(() => ({
    livro: this.livroId(),
    ...(this.prova() ? { prova: this.prova() } : { paginas: this.texto() }),
  }));
  protected async enviar(campo: HTMLInputElement): Promise<void> {
    const [arquivo, livro, prova] = [campo.files?.[0], this.livro(), this.prova()];
    campo.value = '';
    if (!arquivo || !livro) return;
    this.enviando.set(true);
    try {
      this.enviou.emit({
        id: livro.id,
        prova,
        pdf: await this.servico.enviar(livro.id, arquivo, prova),
      });
      this.avisos.sucesso('livros.pdf_salvo');
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.enviando.set(false);
    }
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
