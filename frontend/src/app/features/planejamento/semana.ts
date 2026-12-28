import { Component, computed, inject, input, linkedSignal, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { DataLocalPipe, dataValida, hojeIso, somarDias } from '../../shared/formatos';
import { DataAulaPipe } from '../frequencia/data-aula';
import { Dia } from './dia';
import { AulaPlanejada, segundaDe, TOM_PLANO } from './modelos';
import { PendenciasDePlano } from './pendencias';
import { PlanejamentoService } from './planejamento.service';
import { SeloTurma } from './selo-turma';

/** Aulas da semana e o planejamento de cada uma. Semana e filtros ficam no endereço. */
@Component({
  imports: [
    CabecalhoPagina,
    DataAulaPipe,
    DataLocalPipe,
    Dia,
    Estado,
    Etiqueta,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    PendenciasDePlano,
    RouterLink,
    SeloTurma,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      <cca-cabecalho-pagina
        [titulo]="t('modulos.planejamento')"
        [descricao]="t('planejamento.descricao')"
      />
      <cca-pendencias-plano />
      <section class="pilha">
        <div class="topo">
          <h2 aria-live="polite">
            {{ t('planejamento.semana', { de: inicio() | dataLocal, ate: fim() | dataLocal }) }}
          </h2>
          <div class="acoes">
            <button mat-stroked-button type="button" (click)="mudar(-7)">
              {{ t('planejamento.semana_anterior') }}
            </button>
            <button mat-stroked-button type="button" (click)="mudar(7)">
              {{ t('planejamento.semana_seguinte') }}
            </button>
            @if (inicio() !== atual) {
              <button mat-stroked-button type="button" (click)="filtrar({ semana: null })">
                {{ t('planejamento.esta_semana') }}
              </button>
            }
          </div>
        </div>
        <div class="filtros">
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>{{ t('turmas.turma') }}</mat-label>
            <select matNativeControl #x (change)="filtrar({ turma: x.value || null })">
              <option value="">{{ t('alunos.todas') }}</option>
              @for (o of turmas(); track o.id) {
                <option [value]="o.id" [selected]="o.id === +(turma() ?? 0)">{{ o.nome }}</option>
              }
            </select>
          </mat-form-field>
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>{{ t('alunos.situacao') }}</mat-label>
            <select matNativeControl #s (change)="filtrar({ situacao: s.value || null })">
              <option value="">{{ t('alunos.todas') }}</option>
              @for (o of situacoes; track o) {
                <option [value]="o" [selected]="o === situacao()">
                  {{ t('planejamento.' + o) }}
                </option>
              }
            </select>
          </mat-form-field>
        </div>
        @if (pagina.error()) {
          <cca-estado tipo="erro"
            ><button mat-stroked-button type="button" (click)="pagina.reload()">
              {{ t('acoes.tentar_de_novo') }}
            </button></cca-estado
          >
        } @else if (pagina.isLoading()) {
          <cca-estado tipo="carregando" />
        } @else {
          @for (d of dias(); track d.data) {
            <section class="cartao dia">
              <h3>
                <cca-dia [data]="d.data" />
              </h3>
              <ul class="itens">
                @for (a of d.aulas; track a.turmaId) {
                  <li>
                    <span class="aula">
                      <cca-selo-turma [emoji]="a.emoji" [nome]="a.turma" />
                      <span class="nome">
                        <strong>{{ a.turma }}</strong>
                        <span class="suave">
                          @if (a.inicio) {
                            {{ a.inicio }}–{{ a.fim }} ·
                          }
                          {{ a.livro }} · {{ a.professor }}</span
                        >
                      </span>
                    </span>
                    <span class="acoes">
                      <cca-etiqueta [tom]="tons[a.situacao]">{{
                        t('planejamento.' + a.situacao)
                      }}</cca-etiqueta>
                      @if (a.situacao !== 'FALTA' || a.podePlanejar) {
                        @let rotulo =
                          t(
                            a.situacao === 'FALTA' ? 'planejamento.planejar' : 'planejamento.abrir'
                          );
                        <a
                          mat-stroked-button
                          [routerLink]="['/planejamento', a.turmaId, a.data]"
                          [attr.aria-label]="rotulo + ': ' + a.turma + ', ' + (a.data | dataAula)"
                          >{{ rotulo }}</a
                        >
                      }
                    </span>
                  </li>
                }
              </ul>
            </section>
          } @empty {
            <cca-estado tipo="vazio" [mensagem]="t('planejamento.vazio')" />
          }
        }
      </section>
    </ng-container>
  `,
  styles: `
    .dia {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      gap: 20px;
      align-items: start;
    }
    .dia h3 {
      margin: 0;
    }
    .itens li {
      padding: 12px 0;
    }
    .itens li:first-child {
      border-top: 0;
      padding-top: 6px;
    }
    .itens li:last-child {
      padding-bottom: 0;
    }
    .aula {
      display: flex;
      flex: 1 1 260px;
      align-items: center;
      gap: 12px;
    }
    .nome {
      min-width: 0;
    }
    .nome .suave {
      display: block;
    }
    @media (max-width: 599px) {
      .dia {
        grid-template-columns: minmax(0, 1fr);
        gap: 12px;
      }
    }
  `,
})
export class SemanaDePlanejamento {
  private readonly servico = inject(PlanejamentoService);
  private readonly router = inject(Router);
  readonly semana = input<string>();
  readonly turma = input<string>();
  readonly situacao = input<string>();

  protected readonly tons = TOM_PLANO;
  protected readonly situacoes = ['FALTA', 'REGISTRADO', 'AJUSTE_SOLICITADO', 'AJUSTADO'] as const;
  protected readonly atual = segundaDe(hojeIso());
  protected readonly inicio = computed(() => {
    const s = this.semana();
    return s && dataValida(s) ? segundaDe(s) : this.atual;
  });
  /** Sábado: não há aula no domingo. */
  protected readonly fim = computed(() => somarDias(this.inicio(), 5));
  protected readonly pagina = resource({
    params: () => ({ de: this.inicio(), ate: this.fim() }),
    loader: ({ params }) => this.servico.aulas(params.de, params.ate),
  });
  private readonly aulas = computed(() => (this.pagina.hasValue() ? this.pagina.value() : []));
  /** Acumula as turmas já vistas, para a escolhida não sumir numa semana sem aula dela. */
  protected readonly turmas = linkedSignal<AulaPlanejada[], { id: number; nome: string }[]>({
    source: this.aulas,
    computation: (aulas, antes) =>
      [
        ...new Map([
          ...(antes?.value ?? []).map((x) => [x.id, x] as const),
          ...aulas.map((a) => [a.turmaId, { id: a.turmaId, nome: a.turma }] as const),
        ]).values(),
      ].sort((a, b) => a.nome.localeCompare(b.nome)),
  });
  protected readonly dias = computed(() => {
    const filtradas = this.aulas().filter(
      (a) =>
        (!this.turma() || a.turmaId === Number(this.turma())) &&
        (!this.situacao() || a.situacao === this.situacao()),
    );
    return [...new Set(filtradas.map((a) => a.data))].map((data) => ({
      data,
      aulas: filtradas.filter((a) => a.data === data),
    }));
  });

  protected mudar(dias: number): void {
    this.filtrar({ semana: somarDias(this.inicio(), dias) });
  }
  protected filtrar(queryParams: Record<string, string | null>): void {
    void this.router.navigate([], {
      queryParams,
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
}
