import { Component, computed, inject, input, linkedSignal, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Estado } from '../../shared/estado';
import { DataLocalPipe } from '../../shared/formatos';
import { Periodo, PERIODOS, PontoNoHistorico } from '../tv/modelos';
import { TvService } from '../tv/tv.service';

const PAGINA = 20;

/** De onde veio cada ponto do CCA Champions. */
@Component({
  imports: [
    CabecalhoPagina,
    Estado,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    RouterLink,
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
      <div class="filtros">
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>{{ t('champions.periodo') }}</mat-label>
          <select matNativeControl #p (change)="filtrar('periodo', p.value)">
            @for (x of periodos; track x) {
              <option [value]="x" [selected]="x === escolhido()">
                {{ t('champions.p' + x) }}
              </option>
            }
          </select>
        </mat-form-field>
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
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>{{ t('champions.forma') }}</mat-label>
          <select matNativeControl #f (change)="filtrar('forma', f.value)">
            <option value="">{{ t('alunos.todas') }}</option>
            @for (x of formas(); track x[0]) {
              <option [value]="x[0]" [selected]="x[0] === +(forma() ?? 0)">
                {{ x[1] || t('champions.forma_removida') }}
              </option>
            }
          </select>
        </mat-form-field>
      </div>
      @if (dados()) {
        <section class="cartao pilha" aria-labelledby="titulo-historico">
          <div class="topo">
            <h2 id="titulo-historico">{{ nomeDaTurma() || t('champions.todas_as_turmas') }}</h2>
            <strong role="status">{{ t('champions.n_pontos', { n: total() }) }}</strong>
          </div>
          @if (itens().length) {
            <ul class="itens">
              @for (x of itens().slice(0, limite()); track $index) {
                <li>
                  <div class="texto">
                    <strong>{{ x.criterio || t('champions.forma_removida') }}</strong>
                    <span class="suave">{{ x.emoji }} {{ x.turma }} · {{ quando(x, t) }}</span>
                    <span class="suave">{{ origem(x, t) }}</span>
                    @if (x.alunos.length) {
                      <span class="nomes">{{ x.alunos.join(', ') }}</span>
                    }
                  </div>
                  <div class="valor">
                    <strong>+{{ x.total }}</strong>
                    <span class="suave">{{
                      t(x.quantidade === 1 ? 'champions.conta_um' : 'champions.conta', {
                        n: x.quantidade,
                        cada: x.cada,
                      })
                    }}</span>
                    @if (x.rota) {
                      <a
                        mat-stroked-button
                        [routerLink]="x.rota"
                        [attr.aria-label]="t('thematic.abrir') + ': ' + origem(x, t)"
                        >{{ t('thematic.abrir') }}</a
                      >
                    }
                  </div>
                </li>
              }
            </ul>
            @if (itens().length > limite()) {
              <div>
                <button mat-stroked-button type="button" (click)="limite.set(limite() + pagina)">
                  {{ t('reposicoes.mais') }}
                </button>
              </div>
            }
          } @else {
            <cca-estado tipo="vazio" [mensagem]="t('champions.historico_vazio')" />
          }
        </section>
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
    .topo {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      justify-content: space-between;
      gap: 8px 16px;
    }
    .texto {
      flex: 1 1 320px;
    }
    .nomes {
      display: block;
      margin-top: 4px;
    }
    .valor {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px 12px;
    }
    .valor > strong {
      color: var(--sucesso);
      font-size: 1.125rem;
      font-variant-numeric: tabular-nums;
    }
  `,
})
export class PaginaHistoricoChampions {
  private readonly servico = inject(TvService);
  private readonly router = inject(Router);
  private readonly data = new DataLocalPipe();

  /** Do endereço. */
  readonly periodo = input<string>();
  readonly turma = input<string>();
  readonly forma = input<string>();
  protected readonly pagina = PAGINA;
  protected readonly periodos = PERIODOS;
  protected readonly escolhido = computed<Periodo>(
    () => PERIODOS.find((p) => p === this.periodo()) ?? 'geral',
  );
  protected readonly historico = resource({
    params: () => this.escolhido(),
    loader: ({ params }) => this.servico.historico(params),
  });
  protected readonly dados = computed(() =>
    this.historico.hasValue() ? this.historico.value() : undefined,
  );
  protected readonly formas = computed(() =>
    [...new Map(this.dados()?.itens.map((x) => [x.criterioId, x.criterio]))].sort(
      (x, y) => x[0] - y[0],
    ),
  );
  protected readonly itens = computed(() =>
    (this.dados()?.itens ?? []).filter(
      (x) =>
        (!this.turma() || x.turmaId === Number(this.turma())) &&
        (!this.forma() || x.criterioId === Number(this.forma())),
    ),
  );
  protected readonly total = computed(() => this.itens().reduce((s, x) => s + x.total, 0));
  protected readonly nomeDaTurma = computed(() => {
    const t = this.dados()?.turmas.find((x) => x.id === Number(this.turma()));
    return t && `${t.emoji} ${t.nome}`;
  });
  /** Trocar o filtro volta ao começo da lista. */
  protected readonly limite = linkedSignal({ source: this.itens, computation: () => PAGINA });

  protected quando(x: PontoNoHistorico, t: (c: string, d?: object) => string): string {
    const data = this.data.transform(x.data);
    return x.origem === 'A_MAO' ? t('champions.semana_de', { data }) : data;
  }
  protected origem(x: PontoNoHistorico, t: (c: string, d?: object) => string): string {
    if (x.origem === 'A_MAO')
      return x.por ? t('champions.a_mao_por', { nome: x.por }) : t('champions.a_mao');
    const nome = t(x.origem === 'CLUBE' ? 'champions.pela_presenca' : 'champions.pela_nota');
    return x.tema ? `${nome}: ${x.tema}` : nome;
  }
  protected filtrar(campo: 'periodo' | 'turma' | 'forma', valor: string): void {
    void this.router.navigate([], {
      queryParams: { [campo]: valor || null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
}
