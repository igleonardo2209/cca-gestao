import { Component, computed, inject, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { mdiChevronRight } from '@mdi/js';
import { Estado } from '../../shared/estado';
import { Icone } from '../../shared/icone';
import { SeloTurma } from '../planejamento/selo-turma';
import { AndamentoService } from './andamento.service';
import { BarraPaginas } from './barra-paginas';

/** Cartão do dashboard: onde cada turma está no livro. */
@Component({
  selector: 'cca-lista-andamento',
  imports: [
    BarraPaginas,
    Estado,
    Icone,
    MatButtonModule,
    RouterLink,
    SeloTurma,
    TranslocoDirective,
  ],
  template: `
    <section class="cartao pilha" *transloco="let t">
      <h2>{{ t('cartoes.andamento') }}</h2>
      @if (lista(); as l) {
        <ul class="linhas quadros">
          @for (a of l; track a.turmaId) {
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
            <li class="suave">{{ t('andamento.sem_turmas') }}</li>
          }
        </ul>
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
  protected readonly lista = computed(() =>
    this.pagina.hasValue() ? this.pagina.value() : undefined,
  );
}
