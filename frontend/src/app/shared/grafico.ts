import {
  afterRenderEffect,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Params, Router, RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { mdiChevronDown, mdiChevronUp } from '@mdi/js';
import type { EChartsType } from 'echarts/core';
import { PreferenciasService } from '../core/preferencias.service';
import { Icone } from './icone';

export interface PontoGrafico {
  nome: string;
  valor: number | null;
  /** O valor já escrito, como "87,5%". */
  texto: string;
  /** Para onde o ponto leva. */
  rota?: (string | number)[];
  filtro?: Params;
}
export type TipoGrafico = 'barras' | 'colunas' | 'linha';
export interface Referencia {
  nome: string;
  valor: number;
}

/**
 * Barras deitadas (para nomes), colunas (para meses) ou linha de uma medida só. A tabela logo abaixo
 * tem os mesmos dados e links, para teclado e leitor de tela.
 */
@Component({
  selector: 'cca-grafico',
  imports: [Icone, MatButtonModule, RouterLink, TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
      <div
        #tela
        class="tela"
        role="img"
        [attr.aria-label]="t('grafico.descricao', { titulo: titulo() })"
        [style.height.rem]="altura()"
      ></div>
      @if (sobra(); as n) {
        <button
          mat-stroked-button
          type="button"
          class="mais"
          [attr.aria-expanded]="aberto()"
          (click)="alternar()"
        >
          <span class="rotulo"
            >{{ aberto() ? t('grafico.ver_menos') : t('grafico.ver_mais', { n })
            }}<span class="so-leitor">: {{ titulo() }}</span
            ><cca-icone [desenho]="aberto() ? setas.fechar : setas.abrir"
          /></span>
        </button>
      }
      <details>
        <summary>{{ t('grafico.tabela') }}</summary>
        <table>
          <caption class="so-leitor">
            {{
              titulo()
            }}
          </caption>
          <thead>
            <tr>
              <th scope="col">{{ rotulo() }}</th>
              <th scope="col">{{ medida() }}</th>
            </tr>
          </thead>
          <tbody>
            @for (p of pontos(); track p.nome) {
              <tr>
                <th scope="row">
                  @if (p.rota) {
                    <a class="ir" [routerLink]="p.rota" [queryParams]="p.filtro">{{ p.nome }}</a>
                  } @else {
                    {{ p.nome }}
                  }
                </th>
                <td>{{ p.texto }}</td>
              </tr>
            }
            @if (referencia(); as r) {
              <tr>
                <th scope="row">{{ r.nome }}</th>
                <td>{{ r.valor }}</td>
              </tr>
            }
          </tbody>
        </table>
      </details>
    </ng-container>
  `,
  styles: `
    :host {
      display: grid;
      gap: 8px;
      min-width: 0;
    }
    .tela {
      min-width: 0;
      overflow: hidden;
    }
    .mais {
      justify-self: center;
    }
    .rotulo {
      display: flex;
      gap: 4px;
      align-items: center;
    }
    summary {
      width: fit-content;
      padding: 8px 0;
      color: var(--suave);
      font-size: 0.875rem;
      cursor: pointer;
    }
    table {
      width: 100%;
      border-collapse: collapse;
    }
    th,
    td {
      padding: 6px 0;
      border-top: 1px solid var(--linha);
      font-weight: 400;
      text-align: left;
    }
    thead th {
      color: var(--suave);
      font-size: 0.875rem;
    }
    td,
    th:last-child {
      text-align: right;
      font-variant-numeric: tabular-nums;
    }
  `,
})
export class Grafico {
  private readonly router = inject(Router);
  private readonly preferencias = inject(PreferenciasService).atual;
  private readonly tela = viewChild.required<ElementRef<HTMLElement>>('tela');
  readonly titulo = input.required<string>();
  readonly tipo = input<TipoGrafico>('barras');
  readonly pontos = input.required<PontoGrafico[]>();
  /** Títulos das duas colunas da tabela. */
  readonly rotulo = input.required<string>();
  readonly medida = input.required<string>();
  /** Fim do eixo; sem ele, o maior valor. */
  readonly maximo = input<number>();
  readonly referencia = input<Referencia | null>(null);
  /** Quantas barras aparecem antes do "Ver mais". Sem ele, todas. */
  readonly limite = input(Infinity);

  protected readonly setas = { abrir: mdiChevronDown, fechar: mdiChevronUp };
  protected readonly aberto = signal(false);
  protected readonly sobra = computed(() => Math.max(0, this.pontos().length - this.limite()));
  private readonly visiveis = computed(() =>
    this.aberto() ? this.pontos() : this.pontos().slice(0, this.limite()),
  );
  /** O mesmo eixo com e sem o resto: as barras não mudam de tamanho ao abrir. */
  private readonly eixo = computed(
    () =>
      this.maximo() ??
      (this.sobra() ? Math.max(1, ...this.pontos().map((p) => p.valor ?? 0)) : undefined),
  );

  protected readonly altura = computed(() =>
    this.tipo() !== 'barras'
      ? this.tipo() === 'linha'
        ? 15
        : 12
      : 2.25 * this.visiveis().length + (this.referencia() ? 2.5 : 1),
  );
  private grafico?: EChartsType;

  constructor() {
    const destruir = inject(DestroyRef);
    let vivo = true;
    let observador: ResizeObserver | undefined;
    destruir.onDestroy(() => {
      vivo = false;
      observador?.disconnect();
      this.grafico?.dispose();
    });
    afterRenderEffect(() => {
      const [pontos, tipo, maximo, referencia] = [
        this.visiveis(),
        this.tipo(),
        this.eixo(),
        this.referencia(),
      ];
      // Tema e tamanho do texto mudam as cores e as letras do desenho.
      this.preferencias();
      const el = this.tela().nativeElement;
      void import('./grafico-motor').then(({ init }) => {
        if (!vivo) return;
        if (!this.grafico) {
          this.grafico = init(el, null, { renderer: 'svg' });
          this.grafico.on('click', ({ dataIndex }) => this.abrir(dataIndex));
          observador = new ResizeObserver(() => this.grafico!.resize());
          observador.observe(el);
        }
        this.grafico.resize();
        this.grafico.setOption(opcoes(el, tipo, pontos, maximo, referencia), true);
      });
    });
  }

  protected alternar(): void {
    this.aberto.update((a) => !a);
    // Ao fechar uma lista longa, a página encolhe: o gráfico continua à vista.
    if (!this.aberto())
      requestAnimationFrame(() => this.tela().nativeElement.scrollIntoView({ block: 'nearest' }));
  }
  private abrir(indice: number): void {
    const p = this.visiveis()[indice];
    if (p?.rota) void this.router.navigate(p.rota, { queryParams: p.filtro });
  }
}

/** As cores vêm das variáveis do sistema; o desenho precisa delas já resolvidas. */
function cores(el: HTMLElement) {
  const amostra = el.ownerDocument.createElement('i');
  el.append(amostra);
  const ler = (nome: string) => {
    amostra.style.color = `var(--${nome})`;
    return getComputedStyle(amostra).color;
  };
  const r = {
    dado: ler('grafico'),
    texto: ler('texto'),
    suave: ler('suave'),
    linha: ler('linha'),
    superficie: ler('superficie'),
    fundo: ler('primaria'),
    sobre: ler('sobre-primaria'),
  };
  amostra.remove();
  return r;
}

function opcoes(
  el: HTMLElement,
  tipo: TipoGrafico,
  pontos: PontoGrafico[],
  maximo: number | undefined,
  referencia: Referencia | null,
) {
  const cor = cores(el);
  const estilo = getComputedStyle(el);
  const letra = parseFloat(getComputedStyle(el.ownerDocument.documentElement).fontSize) * 0.8125;
  const fonte = { fontFamily: estilo.fontFamily, fontSize: letra };
  const barras = tipo === 'barras';
  const colunas = tipo === 'colunas';
  const nomes = {
    type: 'category' as const,
    data: pontos.map((p) => p.nome),
    axisTick: { show: false },
    axisLine: { lineStyle: { color: cor.linha } },
    axisLabel: {
      ...fonte,
      color: barras ? cor.texto : cor.suave,
      ...(barras && { width: Math.min(el.clientWidth * 0.42, 180), overflow: 'truncate' as const }),
      hideOverlap: true,
    },
  };
  const valores = {
    type: 'value' as const,
    min: 0,
    max: maximo,
    minInterval: 1,
    splitNumber: 4,
    ...(maximo === 100 && { interval: 25 }),
    axisLabel: { ...fonte, color: cor.suave, show: tipo === 'linha' },
    splitLine: { show: tipo === 'linha', lineStyle: { color: cor.linha } },
  };
  const ultimo = pontos.map((p) => p.valor !== null).lastIndexOf(true);
  return {
    animation: !matchMedia('(prefers-reduced-motion: reduce)').matches,
    animationDuration: 300,
    grid: {
      left: 0,
      right: barras ? letra * 4.5 : colunas ? 0 : letra * 2,
      top: barras ? (referencia ? letra * 2 : 0) : letra * (colunas ? 1.8 : 3.2),
      bottom: 4,
      outerBoundsMode: 'same' as const,
    },
    tooltip: {
      trigger: barras ? ('item' as const) : ('axis' as const),
      confine: true,
      backgroundColor: cor.superficie,
      borderColor: cor.linha,
      textStyle: { ...fonte, color: cor.texto },
      axisPointer: { lineStyle: { color: cor.suave, type: 'solid' as const } },
      // Um elemento, e não HTML em texto: nomes de turma são digitados por pessoas.
      formatter: (x: unknown) => {
        const { dataIndex } = (Array.isArray(x) ? x[0] : x) as { dataIndex: number };
        const caixa = el.ownerDocument.createElement('div');
        const valor = el.ownerDocument.createElement('strong');
        valor.textContent = pontos[dataIndex]?.texto ?? '';
        caixa.append(valor, ` ${pontos[dataIndex]?.nome ?? ''}`);
        return caixa;
      },
    },
    xAxis: barras ? valores : { ...nomes, boundaryGap: colunas || pontos.length < 2 },
    yAxis: barras ? { ...nomes, inverse: true } : valores,
    series: [
      {
        type: barras || colunas ? ('bar' as const) : ('line' as const),
        data: pontos.map((p, i) => ({
          value: p.valor ?? '-',
          cursor: p.rota ? 'pointer' : 'default',
          label: {
            // Nas colunas, o zero já se vê: o número dele só atrapalha.
            show: barras || (colunas ? !!p.valor : i === ultimo),
            // O último valor da linha em uma plaquinha, alinhada para não sair do desenho.
            ...(tipo === 'linha' && {
              color: cor.sobre,
              backgroundColor: cor.fundo,
              borderRadius: 6,
              padding: [6, 10],
              align: pontos.length > 1 ? ('right' as const) : ('center' as const),
              offset: [pontos.length > 1 ? letra * 1.6 : 0, -4],
            }),
          },
        })),
        barMaxWidth: colunas ? 28 : 20,
        symbol: 'circle',
        symbolSize: 10,
        showSymbol: true,
        showAllSymbol: true,
        lineStyle: { width: 2.5, color: cor.dado },
        ...(tipo === 'linha' && {
          areaStyle: {
            opacity: 0.28,
            color: {
              type: 'linear' as const,
              ...{ x: 0, y: 0, x2: 0, y2: 1 },
              colorStops: [
                { offset: 0, color: cor.dado },
                { offset: 1, color: cor.superficie },
              ],
            },
          },
        }),
        itemStyle:
          tipo !== 'linha'
            ? { color: cor.dado, borderRadius: barras ? [0, 4, 4, 0] : [4, 4, 0, 0] }
            : { color: cor.superficie, borderColor: cor.dado, borderWidth: 2.5 },
        label: {
          ...fonte,
          fontWeight: 600 as const,
          position: barras ? ('right' as const) : ('top' as const),
          color: cor.texto,
          formatter: (x: { dataIndex: number }) => pontos[x.dataIndex].texto,
        },
        ...(referencia && {
          markLine: {
            silent: true,
            symbol: 'none',
            animation: false,
            lineStyle: { color: cor.suave, width: 1.5, type: [6, 4] as [number, number] },
            label: {
              ...fonte,
              color: cor.suave,
              position: barras ? ('start' as const) : ('insideEndBottom' as const),
              formatter: `${referencia.nome.replace(/[{}]/g, '')} ${referencia.valor}`,
            },
            data: [barras ? { xAxis: referencia.valor } : { yAxis: referencia.valor }],
          },
        }),
      },
    ],
  };
}
