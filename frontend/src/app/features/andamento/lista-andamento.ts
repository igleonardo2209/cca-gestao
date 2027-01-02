import { Component, computed, inject, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { mdiChevronRight } from '@mdi/js';
import { Estado } from '../../shared/estado';
import { Icone } from '../../shared/icone';
import { Recorte, VerMais } from '../../shared/ver-mais';
import { SeloTurma } from '../planejamento/selo-turma';
import { AndamentoService } from './andamento.service';
import { BarraPaginas } from './barra-paginas';
import { filtrar, Ordem, opcoes, ORDENS } from './modelos';

/** Cartão do dashboard: onde cada turma está no livro. */
@Component({
  selector: 'cca-lista-andamento',
  imports: [
    BarraPaginas,
    Estado,
    Icone,
    MatButtonModule,
    MatFormFieldModule,
    MatSelectModule,
    RouterLink,
    SeloTurma,
    TranslocoDirective,
    VerMais,
  ],
  template: `
    <section class="cartao pilha" *transloco="let t">
      <h2>{{ t('cartoes.andamento') }}</h2>
      @if (lista()) {
        @let o = opcoes();
        @if (total() > 1) {
          <div class="filtros">
            @if (o.livros.length > 1) {
              <mat-form-field appearance="outline" subscriptSizing="dynamic">
                <mat-label>{{ t('andamento.livro') }}</mat-label>
                <mat-select [value]="livroId()" (valueChange)="livroId.set($event); escolheu()">
                  <mat-option [value]="0">{{ t('andamento.todos') }}</mat-option>
                  @for (i of o.livros; track i.id) {
                    <mat-option [value]="i.id">{{ i.nome }}</mat-option>
                  }
                </mat-select>
              </mat-form-field>
            }
            @if (o.professores.length > 1) {
              <mat-form-field appearance="outline" subscriptSizing="dynamic">
                <mat-label>{{ t('andamento.professor') }}</mat-label>
                <mat-select [value]="professor()" (valueChange)="professor.set($event); escolheu()">
                  <mat-option value="">{{ t('andamento.todos') }}</mat-option>
                  @for (p of o.professores; track p) {
                    <mat-option [value]="p">{{ p }}</mat-option>
                  }
                </mat-select>
              </mat-form-field>
            }
            <mat-form-field appearance="outline" subscriptSizing="dynamic">
              <mat-label>{{ t('andamento.ordem') }}</mat-label>
              <mat-select [value]="ordem()" (valueChange)="ordenar($event)">
                @for (i of ordens; track i) {
                  <mat-option [value]="i">{{ t('andamento.ordem_' + i) }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
          </div>
        }
        <ul #turmas class="linhas quadros">
          @for (a of recorte.visiveis(); track a.turmaId) {
            <li>
              <a [routerLink]="['/turmas', a.turmaId]">
                <cca-selo-turma [emoji]="a.emoji" [nome]="a.nome" />
                <span class="texto">
                  <strong>{{ a.nome }}</strong>
                  <span class="suave">{{ a.livro }} · {{ a.professor }}</span>
                  <cca-barra-paginas [andamento]="a" />
                </span>
                <cca-icone [desenho]="seta" />
              </a>
            </li>
          } @empty {
            <li class="suave">
              {{ t(total() ? 'andamento.nenhuma_no_filtro' : 'andamento.sem_turmas') }}
            </li>
          }
        </ul>
        <cca-ver-mais [de]="recorte" [titulo]="t('cartoes.andamento')" [alvo]="turmas" />
      } @else if (pagina.error()) {
        <cca-estado tipo="erro"
          ><button mat-stroked-button type="button" (click)="pagina.reload()">
            {{ t('acoes.tentar_de_novo') }}
          </button></cca-estado
        >
      } @else {
        <cca-estado tipo="carregando" />
      }
    </section>
  `,
  styles: `
    :host {
      container-type: inline-size;
      display: block;
    }
    .filtros {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
      gap: 12px;
    }
    /* Estreito: livro e professor lado a lado, e a ordem embaixo, na largura toda. */
    @container (max-width: 599px) {
      .filtros > :last-child {
        grid-column: 1 / -1;
      }
    }
    .texto {
      flex: 1;
      min-width: 0;
    }
    cca-barra-paginas {
      margin-top: 6px;
    }
    @container (min-width: 760px) {
      ul {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
  `,
})
export class ListaAndamento {
  private readonly servico = inject(AndamentoService);
  protected readonly seta = mdiChevronRight;
  protected readonly pagina = resource({ loader: () => this.servico.listar() });
  protected readonly livroId = signal(0);
  protected readonly professor = signal('');
  protected readonly ordem = signal<Ordem>('todos');
  protected readonly ordens = ORDENS;
  private readonly todas = computed(() =>
    this.pagina.hasValue() ? this.pagina.value() : undefined,
  );
  protected readonly total = computed(() => this.todas()?.length ?? 0);
  protected readonly opcoes = computed(() => opcoes(this.todas() ?? []));
  protected readonly lista = computed(() => {
    const todas = this.todas();
    return (
      todas &&
      filtrar(todas, {
        livroId: this.livroId(),
        professor: this.professor(),
        ordem: this.ordem(),
      })
    );
  });

  protected readonly recorte = new Recorte(
    () => this.lista() ?? [],
    () => 4,
  );

  /** "Todos" desfaz tudo: volta a mostrar todas as turmas, como quando o dashboard abriu. */
  protected ordenar(ordem: Ordem): void {
    this.ordem.set(ordem);
    if (ordem !== 'todos') return;
    this.livroId.set(0);
    this.professor.set('');
  }
  /** Com um livro ou professor escolhido, "Todos" já não é verdade, e precisa poder ser tocado. */
  protected escolheu(): void {
    if (this.ordem() === 'todos') this.ordem.set('az');
  }
}
