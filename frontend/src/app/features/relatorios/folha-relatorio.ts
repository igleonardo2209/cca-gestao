import {
  afterRenderEffect,
  Component,
  computed,
  DestroyRef,
  DOCUMENT,
  ElementRef,
  inject,
  input,
  linkedSignal,
} from '@angular/core';

import { TranslocoDirective } from '@jsverse/transloco';
import { ambiente } from '../../config/ambiente';
import { Canto } from '../documentos/canto';
import { CelulasRelatorio } from './celulas';
import { ColunaRelatorio, LinhaRelatorio, Relatorio } from './modelos';

/** Larguras das colunas, iguais em todas as páginas, e a primeira linha de cada uma. */
interface Divisao {
  larguras: number[];
  inicios: number[];
}

/** Reparte as linhas pela altura que cabe. Linha maior que a página fica sozinha nela. */
export function repartir(alturas: number[], primeira: number, demais: number): number[] {
  const inicios = [0];
  let livre = primeira;
  alturas.forEach((h, i) => {
    if (h > livre && i > inicios.at(-1)!) {
      inicios.push(i);
      livre = demais;
    }
    livre -= h;
  });
  return inicios;
}

/**
 * O relatório com o visual dos documentos (moldura.scss), em quantas folhas A4 forem precisas.
 * As páginas são montadas aqui, e não pelo navegador: só assim cada uma recebe cantos e cabeçalho.
 * Primeiro desenha tudo fora da vista, no tamanho do papel, para medir; depois mostra as páginas.
 */
@Component({
  selector: 'cca-folha-relatorio',
  imports: [Canto, TranslocoDirective],
  host: { class: 'deitada', '[class.medindo]': '!divisao()' },
  templateUrl: './folha-relatorio.html',
  styleUrls: ['../documentos/moldura.scss', './folha-relatorio.scss'],
})
export class FolhaRelatorio {
  readonly relatorio = input.required<Relatorio>();
  readonly linhas = input.required<LinhaRelatorio[]>();
  readonly titulo = input.required<string>();
  readonly descritos = input.required<[string, string][]>();
  /** Vai na faixa vermelha: o período ou, sem ele, a data. */
  readonly faixa = input.required<string>();

  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly celulas = inject(CelulasRelatorio);
  protected readonly demonstracao = ambiente.demonstracao;

  /** Primeira palavra grande e o resto na linha de baixo, como "Declaração / de matrícula". */
  protected readonly partes = computed(() => {
    const [grande, ...resto] = this.titulo().split(' ');
    return [grande, resto.join(' ')];
  });
  /** Sem repetir o que já está na faixa. */
  protected readonly dados = computed(() =>
    this.descritos().filter(([, valor]) => valor !== this.faixa()),
  );
  protected readonly escola = computed(() => {
    const { cabecalho, rodape, linhas } = this.relatorio().escola;
    const dados = linhas.map((l) => (l.item === 'cnpj' ? `CNPJ ${l.valor}` : l.valor));
    return [cabecalho, ...dados, rodape].filter(Boolean).join(' · ');
  });
  protected readonly divisao = linkedSignal<unknown, Divisao | null>({
    source: () => [this.relatorio(), this.linhas(), this.titulo(), this.descritos()],
    computation: () => null,
  });
  protected readonly paginas = computed(() => {
    const inicios = this.divisao()?.inicios;
    return (inicios ?? [0, 0]).map((de, i) => ({
      primeira: i === 0,
      // Medindo: todas as linhas na primeira folha e nenhuma na segunda.
      linhas: inicios ? this.linhas().slice(de, inicios[i + 1]) : i ? [] : this.linhas(),
    }));
  });
  protected readonly numerica = (c: ColunaRelatorio) =>
    c.tipo === 'numero' || c.tipo === 'percentual';

  constructor() {
    const doc = inject(DOCUMENT);
    const estilo = doc.createElement('style');
    estilo.textContent = '@page { size: A4 landscape; margin: 0; }';
    doc.head.append(estilo);
    inject(DestroyRef).onDestroy(() => estilo.remove());
    afterRenderEffect(() => {
      if (!this.divisao()) this.divisao.set(this.medir());
    });
  }

  private medir(): Divisao {
    const altura = (e: Element) => e.getBoundingClientRect().height;
    const [primeira, demais] = [...this.el.querySelectorAll('.corpo')].map(altura);
    const titulos = this.el.querySelector('thead')!;
    const linhas = [...this.el.querySelectorAll('.corpo')][0].querySelectorAll('tbody tr');
    const colunas = [...titulos.querySelectorAll('th')].map((c) => c.getBoundingClientRect().width);
    const total = colunas.reduce((s, l) => s + l, 0);
    // Duas linhas de folga: na tela a folha é menor, mas as divisórias seguem com 1px e somam.
    const usado = altura(titulos) + 36;
    return {
      larguras: colunas.map((l) => (l / total) * 100),
      inicios: repartir([...linhas].map(altura), primeira - usado, demais - usado),
    };
  }
}
