import { Component, computed, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { PreferenciasService } from '../../core/preferencias.service';
import { Grafico, PontoGrafico } from '../../shared/grafico';
import { PercentualPipe } from '../frequencia/percentual';
import { DadosGraficos, IdGrafico, Ponto } from './modelos';

interface Forma {
  linha?: boolean;
  percentual?: boolean;
  /** Eixo até 100, ou mais quando algum valor passa disso. */
  cem?: boolean;
  /** O período escolhido vale para este gráfico. */
  periodo?: boolean;
  modulo: string;
  ponto?: (p: Ponto) => Pick<PontoGrafico, 'rota' | 'filtro'>;
}
const daTurma = (p: Ponto) => ({ rota: ['/turmas', p.chave!] });
const FORMAS: Record<IdGrafico, Forma> = {
  idiomas: {
    modulo: 'alunos',
    ponto: (p) => ({ rota: ['/alunos'], filtro: { situacao: 'ATIVO', idioma: p.chave } }),
  },
  turmas: { modulo: 'turmas', ponto: daTurma },
  ocupacao: { modulo: 'turmas', percentual: true, cem: true, ponto: daTurma },
  medias: {
    modulo: 'avaliacoes',
    cem: true,
    ponto: (p) => ({ rota: ['/avaliacoes', p.chave!] }),
  },
  desempenho: { modulo: 'avaliacoes', percentual: true, cem: true },
  aprovacao: { modulo: 'avaliacoes/ano-letivo', periodo: true },
  frequencia: { modulo: 'frequencia', linha: true, percentual: true, cem: true, periodo: true },
  evolucao: { modulo: 'alunos', linha: true, periodo: true },
};

@Component({
  selector: 'cca-cartao-grafico',
  imports: [Grafico, MatButtonModule, RouterLink, TranslocoDirective],
  providers: [PercentualPipe],
  template: `
    <section class="cartao pilha" *transloco="let t">
      <div class="topo">
        <div>
          <h2>{{ titulo() }}</h2>
          <p class="suave">
            {{ t('grafico.ajuda_' + tipo())
            }}{{ forma().periodo ? ' ' + t('painel.no_periodo') : '' }}
          </p>
        </div>
        <a mat-stroked-button [routerLink]="'/' + forma().modulo"
          >{{ t('painel.abrir') }}<span class="so-leitor">: {{ titulo() }}</span></a
        >
      </div>
      @if (pontos().length) {
        <cca-grafico
          [titulo]="titulo()"
          [tipo]="forma().linha ? 'linha' : 'barras'"
          [pontos]="pontos()"
          [rotulo]="t('grafico.rotulo_' + tipo())"
          [medida]="t('grafico.medida_' + tipo())"
          [maximo]="maximo()"
          [referencia]="referencia()"
        />
      } @else {
        <p class="vazio">{{ t('grafico.vazio_' + tipo()) }}</p>
      }
    </section>
  `,
  styles: `
    section {
      height: 100%;
      box-sizing: border-box;
      align-content: start;
    }
    .topo {
      flex-wrap: nowrap;
      align-items: flex-start;
    }
    .vazio {
      padding: 32px 0;
      color: var(--suave);
      text-align: center;
    }
  `,
})
export class CartaoGrafico {
  private readonly t = inject(TranslocoService);
  private readonly percentual = inject(PercentualPipe);
  private readonly preferencias = inject(PreferenciasService).atual;
  /** Lido em cada texto calculado, para refazer quando a pessoa troca o idioma. */
  private readonly idioma = computed(() => this.preferencias().idioma);
  readonly tipo = input.required<IdGrafico>();
  readonly dados = input.required<DadosGraficos>();

  protected readonly forma = computed(() => FORMAS[this.tipo()]);
  protected readonly titulo = computed(() => {
    this.idioma();
    return this.t.translate(`cartoes.grafico_${this.tipo()}`);
  });
  protected readonly pontos = computed(() => {
    const { ponto, percentual, linha } = this.forma();
    return this.dados().series[this.tipo()].map((p): PontoGrafico => ({
      nome: linha
        ? this.data(p.nome)
        : this.tipo() === 'aprovacao'
          ? this.t.translate(`grafico.${p.nome}`)
          : p.nome,
      valor: p.valor,
      texto: percentual
        ? this.percentual.transform(p.valor)
        : (p.valor?.toLocaleString(this.idioma()) ?? '–'),
      ...(p.chave && ponto?.(p)),
    }));
  });
  protected readonly maximo = computed(() =>
    this.forma().cem ? Math.max(100, ...this.pontos().map((p) => p.valor ?? 0)) : undefined,
  );
  protected readonly referencia = computed(() => {
    this.idioma();
    const { limiteFrequencia, mediaMinima } = this.dados();
    if (this.tipo() === 'frequencia')
      return { nome: this.t.translate('grafico.alerta'), valor: limiteFrequencia };
    if (this.tipo() === 'medias' && mediaMinima !== null)
      return { nome: this.t.translate('grafico.minima'), valor: mediaMinima };
    return null;
  });

  private data(iso: string): string {
    return new Date(`${iso}T00:00:00Z`)
      .toLocaleDateString(this.idioma(), {
        timeZone: 'UTC',
        ...(this.dados().intervalo === 'mes'
          ? { month: 'short', year: '2-digit' }
          : { day: '2-digit', month: '2-digit' }),
      })
      .replace('.', '');
  }
}
