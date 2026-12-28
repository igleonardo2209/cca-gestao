import { Component, computed, inject, input, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { SessaoService } from '../../core/sessao.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Estado } from '../../shared/estado';
import { simplificar } from '../../shared/formatos';
import { ComunicadosService } from './comunicados.service';
import { ListaComunicados } from './lista-comunicados';
import { PRIORIDADES } from './modelos';

/** Todos os comunicados, dos mais novos aos anteriores. Os filtros ficam no endereço. */
@Component({
  imports: [
    CabecalhoPagina,
    Estado,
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
            <label class="opcao"
              ><input
                type="checkbox"
                #n
                [checked]="!!naoLidos()"
                (change)="filtrar({ naoLidos: n.checked ? 1 : null })"
              />{{ t('comunicados.so_nao_lidos') }}</label
            >
          </div>
          @if (lista().length) {
            <cca-lista-comunicados [comunicados]="lista()" />
          } @else {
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
})
export class PaginaComunicados {
  private readonly servico = inject(ComunicadosService);
  private readonly router = inject(Router);
  protected readonly podeEditar = inject(SessaoService).pode('comunicados:editar');
  readonly busca = input<string>();
  readonly prioridade = input<string>();
  readonly naoLidos = input<string>();
  protected readonly prioridades = PRIORIDADES;
  protected readonly pagina = resource({ loader: () => this.servico.listar() });
  protected readonly filtrado = computed(
    () => !!(this.busca() || this.prioridade() || this.naoLidos()),
  );
  protected readonly lista = computed(() => {
    const busca = simplificar(this.busca()).trim();
    return (this.pagina.hasValue() ? this.pagina.value() : []).filter(
      (c) =>
        simplificar(`${c.titulo} ${c.por}`).includes(busca) &&
        (!this.prioridade() || c.prioridade === this.prioridade()) &&
        (!this.naoLidos() || (!c.agendado && !c.meu && !c.lidoEm)),
    );
  });

  protected filtrar(mudanca: Record<string, string | number | null>): void {
    void this.router.navigate([], {
      queryParams: mudanca,
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
}
