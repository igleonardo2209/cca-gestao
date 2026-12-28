import { Component, computed, inject, linkedSignal, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslocoDirective } from '@jsverse/transloco';
import { PreferenciasService } from '../../core/preferencias.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Estado } from '../../shared/estado';
import { hojeIso } from '../../shared/formatos';
import { ListaAniversariantes } from './lista-aniversariantes';
import { TipoAniversariante } from './modelos';
import { PainelService } from './painel.service';

@Component({
  imports: [
    CabecalhoPagina,
    Estado,
    ListaAniversariantes,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      <cca-cabecalho-pagina
        [titulo]="t('aniversarios.titulo_mes', { mes: meses()[mes() - 1] })"
        [descricao]="t('aniversarios.descricao')"
      >
        <button
          class="nao-imprime"
          mat-stroked-button
          type="button"
          [disabled]="!filtrados().length"
          (click)="imprimir()"
        >
          {{ t('aniversarios.imprimir') }}
        </button>
      </cca-cabecalho-pagina>
      <div class="filtros nao-imprime">
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>{{ t('aniversarios.mes') }}</mat-label>
          <select matNativeControl #m (change)="mes.set(+m.value)">
            @for (nome of meses(); track $index) {
              <option [value]="$index + 1" [selected]="$index + 1 === mes()">{{ nome }}</option>
            }
          </select>
        </mat-form-field>
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>{{ t('aniversarios.quem') }}</mat-label>
          <select matNativeControl #q (change)="tipo.set($any(q.value))">
            <option value="">{{ t('alunos.todos') }}</option>
            @for (x of tipos(); track x) {
              <option [value]="x" [selected]="x === tipo()">{{ t('modulos.' + x) }}</option>
            }
          </select>
        </mat-form-field>
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>{{ t('aniversarios.grupo') }}</mat-label>
          <select matNativeControl #g (change)="grupo.set(g.value)">
            <option value="">{{ t('painel.todos_filtro') }}</option>
            @for (x of grupos(); track x) {
              <option [value]="x" [selected]="x === grupo()">{{ x }}</option>
            }
          </select>
        </mat-form-field>
      </div>
      @if (dados.isLoading()) {
        <cca-estado tipo="carregando" />
      } @else if (dados.error()) {
        <cca-estado tipo="erro"
          ><button mat-stroked-button type="button" (click)="dados.reload()">
            {{ t('acoes.tentar_de_novo') }}
          </button></cca-estado
        >
      } @else if (filtrados().length) {
        <section class="cartao">
          <cca-lista-aniversariantes [pessoas]="filtrados()" />
        </section>
      } @else {
        <cca-estado tipo="vazio" [mensagem]="t('aniversarios.nenhum')" />
      }
    </ng-container>
  `,
})
export class Aniversariantes {
  private readonly servico = inject(PainelService);
  private readonly preferencias = inject(PreferenciasService).atual;
  protected readonly mes = signal(Number(hojeIso().slice(5, 7)));
  protected readonly tipo = signal<TipoAniversariante | ''>('');
  protected readonly meses = computed(() =>
    Array.from({ length: 12 }, (_, i) =>
      new Date(Date.UTC(2024, i, 1)).toLocaleDateString(this.preferencias().idioma, {
        month: 'long',
        timeZone: 'UTC',
      }),
    ),
  );
  protected readonly dados = resource({
    params: () => this.mes(),
    loader: ({ params }) => this.servico.aniversariantes(params),
  });
  private readonly pessoas = computed(() => (this.dados.hasValue() ? this.dados.value() : []));
  protected readonly tipos = computed(() => [...new Set(this.pessoas().map((p) => p.tipo))]);
  private readonly doTipo = computed(() =>
    this.pessoas().filter((p) => !this.tipo() || p.tipo === this.tipo()),
  );
  protected readonly grupos = computed(() =>
    [...new Set(this.doTipo().flatMap((p) => p.grupos))].sort((a, b) => a.localeCompare(b)),
  );
  /** Volta a "todos" quando a turma ou o setor escolhido não existe na nova lista. */
  protected readonly grupo = linkedSignal<string[], string>({
    source: this.grupos,
    computation: (grupos, antes) => (antes && grupos.includes(antes.value) ? antes.value : ''),
  });
  protected readonly filtrados = computed(() =>
    this.doTipo().filter((p) => !this.grupo() || p.grupos.includes(this.grupo())),
  );
  protected imprimir(): void {
    window.print();
  }
}
