import { buscar, palavras } from '../../shared/buscar';
import { Component, computed, inject, input, resource } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { SessaoService } from '../../core/sessao.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Estado } from '../../shared/estado';
import { FiltroRapido, OpcaoFiltro } from '../../shared/filtro-rapido';
import { ComunicadosService } from './comunicados.service';
import { ListaComunicados } from './lista-comunicados';
import { naFila, paraLer, PRIORIDADES } from './modelos';

/** Todos os comunicados, dos mais novos aos anteriores. Os filtros ficam no endereço. */
@Component({
  imports: [
    CabecalhoPagina,
    Estado,
    FiltroRapido,
    ListaComunicados,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    RouterLink,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      <cca-cabecalho-pagina
        [titulo]="t('modulos.comunicados')"
        [descricao]="t('comunicados.descricao')"
      >
        @if (podeEditar) {
          <a mat-flat-button routerLink="novo">{{ t('comunicados.novo') }}</a>
        }
      </cca-cabecalho-pagina>
      @if (pagina.hasValue()) {
        <section class="cartao pilha">
          <cca-filtro-rapido
            [rotulo]="t('comunicados.mostrar')"
            [opcoes]="opcoes()"
            [ativo]="mostrar() ?? ''"
            (escolher)="filtrar({ mostrar: $event || null })"
          />
          <div class="filtros">
            <mat-form-field appearance="outline" subscriptSizing="dynamic">
              <mat-label>{{ t('comunicados.buscar') }}</mat-label>
              <input
                matInput
                type="search"
                #b
                [value]="busca() ?? ''"
                (input)="filtrar({ busca: b.value || null })"
              />
            </mat-form-field>
            <mat-form-field appearance="outline" subscriptSizing="dynamic">
              <mat-label>{{ t('comunicados.prioridade') }}</mat-label>
              <select matNativeControl #p (change)="filtrar({ prioridade: p.value || null })">
                <option value="">{{ t('alunos.todas') }}</option>
                @for (x of prioridades; track x) {
                  <option [value]="x" [selected]="x === prioridade()">
                    {{ t('comunicados.' + x) }}
                  </option>
                }
              </select>
            </mat-form-field>
          </div>
          @for (g of grupos(); track g.nome) {
            <div class="grupo">
              <h2>{{ t('comunicados.' + g.nome) }}</h2>
              <cca-lista-comunicados [comunicados]="g.itens" />
            </div>
          } @empty {
            <cca-estado
              tipo="vazio"
              [mensagem]="t(filtrado() ? 'comunicados.vazio_filtro' : 'comunicados.vazio')"
            />
          }
        </section>
      } @else if (pagina.error()) {
        <cca-estado tipo="erro"
          ><button mat-stroked-button type="button" (click)="pagina.reload()">
            {{ t('acoes.tentar_de_novo') }}
          </button></cca-estado
        >
      } @else {
        <cca-estado tipo="carregando" />
      }
    </ng-container>
  `,
  styles: `
    .grupo {
      display: grid;
      gap: 10px;
    }
    h2 {
      margin: 0;
      color: var(--suave);
      font-size: 0.9375rem;
    }
  `,
})
export class PaginaComunicados {
  private readonly servico = inject(ComunicadosService);
  private readonly router = inject(Router);
  private readonly t = inject(TranslocoService);
  private readonly idioma = toSignal(this.t.selectTranslation());
  protected readonly podeEditar = inject(SessaoService).pode('comunicados:editar');
  readonly busca = input<string>();
  readonly prioridade = input<string>();
  /** `PARA_LER`, `AGENDADOS` ou nada, para todos. */
  readonly mostrar = input<string>();
  protected readonly prioridades = PRIORIDADES;
  protected readonly pagina = resource({ loader: () => this.servico.listar() });
  protected readonly filtrado = computed(
    () => !!(this.busca() || this.prioridade() || this.mostrar()),
  );
  /** O que falta ler vem primeiro; cada comunicado aparece em um grupo só. */
  private readonly separados = computed(() => {
    const todos = this.pagina.hasValue() ? this.pagina.value() : [];
    return [
      { nome: 'PARA_LER', itens: naFila(todos) },
      { nome: 'AGENDADOS', itens: todos.filter((c) => c.agendado) },
      { nome: 'PUBLICADOS', itens: todos.filter((c) => !c.agendado && !paraLer(c)) },
    ];
  });
  protected readonly opcoes = computed((): OpcaoFiltro[] => {
    this.idioma();
    const [ler, agendados] = this.separados();
    return [
      { id: '', rotulo: this.t.translate('alunos.todos') },
      ...[ler, ...(this.podeEditar ? [agendados] : [])].map((g) => ({
        id: g.nome,
        rotulo: this.t.translate<string>(`comunicados.${g.nome}`),
        n: g.itens.length,
      })),
    ];
  });
  protected readonly grupos = computed(() => {
    const grupos = this.separados().filter((g) => !this.mostrar() || g.nome === this.mostrar());
    const achados = new Set(
      buscar(
        grupos
          .flatMap((g) => g.itens)
          .filter((c) => !this.prioridade() || c.prioridade === this.prioridade()),
        this.busca() ?? '',
        (c) => c.titulo,
        (c) => [c.por, ...palavras(c.titulo)],
      ),
    );
    return grupos
      .map((g) => ({ nome: g.nome, itens: g.itens.filter((c) => achados.has(c)) }))
      .filter((g) => g.itens.length);
  });

  protected filtrar(mudanca: Record<string, string | number | null>): void {
    void this.router.navigate([], {
      queryParams: mudanca,
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
}
