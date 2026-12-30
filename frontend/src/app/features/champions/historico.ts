import { Component, computed, inject, input, linkedSignal, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Estado } from '../../shared/estado';
import { FiltroRapido, OpcaoFiltro } from '../../shared/filtro-rapido';
import { Periodo, PERIODOS, PontoNoHistorico } from '../tv/modelos';
import { TvService } from '../tv/tv.service';
import { ListaPontos } from './lista-pontos';
import { SeloPonto } from './selo-ponto';

const PAGINA = 20;

/** De onde veio cada ponto do CCA Champions. */
@Component({
  imports: [
    CabecalhoPagina,
    Estado,
    FiltroRapido,
    ListaPontos,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    RouterLink,
    SeloPonto,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      <cca-cabecalho-pagina
        [titulo]="t('champions.historico')"
        [descricao]="t('champions.historico_descricao')"
      >
        <a mat-stroked-button routerLink="/champions">{{ t('champions.voltar') }}</a>
      </cca-cabecalho-pagina>
      <div class="filtros-topo">
        <div class="turmas">
          <cca-filtro-rapido
            [rotulo]="t('champions.quais_turmas')"
            [opcoes]="[{ id: 'todas', rotulo: t('champions.todas_juntas') }]"
            [ativo]="semFiltro() ? 'todas' : ''"
            (escolher)="verTudo()"
          />
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>{{ t('turmas.turma') }}</mat-label>
            <select matNativeControl #u (change)="filtrar('turma', u.value)">
              <option value="">{{ t('alunos.todas') }}</option>
              @for (x of dados()?.turmas; track x.id) {
                <option [value]="x.id" [selected]="x.id === +(turma() ?? 0)">
                  {{ x.emoji }} {{ x.nome }}
                </option>
              }
            </select>
          </mat-form-field>
        </div>
        <cca-filtro-rapido
          [rotulo]="t('champions.periodo')"
          [opcoes]="opcoesDePeriodo(t)"
          [ativo]="escolhido()"
          (escolher)="filtrar('periodo', $event)"
        />
      </div>
      @if (dados()) {
        <section class="cartao resumo" aria-labelledby="titulo-resumo">
          <div class="geral">
            <h2 id="titulo-resumo">{{ nomeDaTurma() || t('champions.todas_as_turmas') }}</h2>
            <p>
              <strong>{{ soma(daTurma()) }}</strong> {{ t('champions.pontos') }}
            </p>
          </div>
          @if (formas().length) {
            <div class="formas" role="group" [attr.aria-label]="t('champions.forma')">
              @for (f of formas(); track f.id) {
                <button
                  type="button"
                  [attr.aria-pressed]="f.id === +(forma() ?? 0)"
                  (click)="filtrar('forma', f.id === +(forma() ?? 0) ? '' : '' + f.id)"
                >
                  <cca-selo-ponto [tipo]="f.tipo" />
                  <span>
                    <strong>{{ t('champions.n_pontos', { n: f.pontos }) }}</strong>
                    <span class="suave">{{ f.nome || t('champions.forma_removida') }}</span>
                  </span>
                </button>
              }
            </div>
            <p class="suave ajuda" role="status">
              {{
                forma()
                  ? t('champions.so_uma_forma', { n: soma(itens()) })
                  : t('champions.toque_na_forma')
              }}
            </p>
          }
        </section>
        @if (itens().length) {
          <cca-lista-pontos [itens]="itens().slice(0, limite())" [comTurma]="!nomeDaTurma()" />
        } @else {
          <cca-estado
            tipo="vazio"
            [mensagem]="
              t(formas().length ? 'champions.historico_vazio' : 'champions.sem_pontos_no_periodo')
            "
          />
        }
        @if (itens().length > limite()) {
          <div class="mais">
            <button mat-stroked-button type="button" (click)="limite.set(limite() + pagina)">
              {{ t('reposicoes.mais') }}
            </button>
          </div>
        }
      } @else if (historico.isLoading()) {
        <cca-estado tipo="carregando" />
      } @else {
        <cca-estado tipo="erro"
          ><button mat-stroked-button type="button" (click)="historico.reload()">
            {{ t('acoes.tentar_de_novo') }}
          </button></cca-estado
        >
      }
    </ng-container>
  `,
  styles: `
    .filtros-topo {
      display: grid;
      gap: 12px;
    }
    .turmas {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px;
    }
    .turmas mat-form-field {
      flex: 0 1 280px;
    }
    .resumo {
      display: grid;
      gap: 16px;
    }
    .geral {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 4px 24px;
    }
    .geral p,
    .ajuda {
      margin: 0;
    }
    .geral p strong {
      color: var(--primaria);
      font-size: 2.25rem;
      line-height: 1;
      font-variant-numeric: tabular-nums;
    }
    .formas {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 230px), 1fr));
      gap: 12px;
    }
    .formas button {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px;
      border: 2px solid var(--linha);
      border-radius: 14px;
      background: var(--superficie);
      color: var(--texto);
      font: inherit;
      text-align: left;
      cursor: pointer;
    }
    .formas button:hover {
      background: var(--realce);
    }
    .formas button[aria-pressed='true'] {
      border-color: var(--primaria);
      background: var(--realce);
    }
    .formas button > span {
      min-width: 0;
      overflow-wrap: anywhere;
    }
    .formas button > span > * {
      display: block;
    }
    .formas .suave {
      font-size: 0.875rem;
    }
    .mais {
      display: grid;
      justify-content: center;
    }
  `,
})
export class PaginaHistoricoChampions {
  private readonly servico = inject(TvService);
  private readonly router = inject(Router);

  /** Do endereço. */
  readonly periodo = input<string>();
  readonly turma = input<string>();
  readonly forma = input<string>();
  protected readonly pagina = PAGINA;
  protected readonly escolhido = computed<Periodo>(
    () => PERIODOS.find((p) => p === this.periodo()) ?? 'geral',
  );
  /** O histórico geral: todas as turmas, todas as formas, o ano todo. */
  protected readonly semFiltro = computed(
    () => !this.turma() && !this.forma() && this.escolhido() === 'geral',
  );
  protected readonly historico = resource({
    params: () => this.escolhido(),
    loader: ({ params }) => this.servico.historico(params),
  });
  protected readonly dados = computed(() =>
    this.historico.hasValue() ? this.historico.value() : undefined,
  );
  protected readonly daTurma = computed(() =>
    (this.dados()?.itens ?? []).filter((x) => !this.turma() || x.turmaId === Number(this.turma())),
  );
  /** Quanto veio de cada forma de pontuar. */
  protected readonly formas = computed(() => {
    const ids = [...new Set(this.daTurma().map((x) => x.criterioId))].sort((x, y) => x - y);
    return ids.map((id) => {
      const itens = this.daTurma().filter((x) => x.criterioId === id);
      return { id, nome: itens[0].criterio, tipo: itens[0].tipo, pontos: this.soma(itens) };
    });
  });
  protected readonly itens = computed(() =>
    this.daTurma().filter((x) => !this.forma() || x.criterioId === Number(this.forma())),
  );
  protected readonly nomeDaTurma = computed(() => {
    const t = this.dados()?.turmas.find((x) => x.id === Number(this.turma()));
    return t && `${t.emoji} ${t.nome}`;
  });
  /** Trocar o filtro volta ao começo da lista. */
  protected readonly limite = linkedSignal({ source: this.itens, computation: () => PAGINA });

  protected soma(l: PontoNoHistorico[]): number {
    return l.reduce((s, x) => s + x.total, 0);
  }
  protected opcoesDePeriodo(t: (c: string) => string): OpcaoFiltro[] {
    return PERIODOS.map((id) => ({ id, rotulo: t('champions.p' + id) }));
  }
  protected verTudo(): void {
    void this.router.navigate([], { queryParams: {}, replaceUrl: true });
  }
  protected filtrar(campo: 'periodo' | 'turma' | 'forma', valor: string): void {
    void this.router.navigate([], {
      queryParams: { [campo]: valor || null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
}
