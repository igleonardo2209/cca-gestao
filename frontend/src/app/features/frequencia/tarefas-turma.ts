import { Component, computed, inject, input, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { Avatar } from '../../shared/avatar';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { DataLocalPipe } from '../../shared/formatos';
import { Dia } from '../planejamento/dia';
import { FrequenciaService } from './frequencia.service';
import { TOM_ENTREGA } from './tarefas';

/** Histórico das tarefas de casa de uma turma: por tarefa e por aluno. */
@Component({
  imports: [
    Avatar,
    CabecalhoPagina,
    DataLocalPipe,
    Dia,
    Estado,
    Etiqueta,
    MatButtonModule,
    RouterLink,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      @if (dados(); as d) {
        <cca-cabecalho-pagina
          [titulo]="t('tarefas.da_turma', { nome: d.nome })"
          [descricao]="d.livro"
        >
          <a mat-stroked-button [routerLink]="['/frequencia', d.id]">{{
            t('frequencia.ver_aulas')
          }}</a>
          <a mat-stroked-button [routerLink]="['/turmas', d.id]">{{ t('tarefas.ver_turma') }}</a>
        </cca-cabecalho-pagina>

        <section class="cartao pilha">
          <div>
            <h2>{{ t('tarefas.por_aluno') }}</h2>
            <p class="suave">{{ t('tarefas.por_aluno_ajuda', { livro: d.livro }) }}</p>
          </div>
          <ul class="itens">
            @for (a of d.alunos; track a.id) {
              <li>
                <span class="pessoa">
                  <cca-avatar [nome]="a.nome" dono="alunos" [id]="a.id" [foto]="a.foto" />
                  <span>
                    <a class="ir" [routerLink]="['/alunos', a.id]">{{ a.nome }}</a>
                    <span class="suave">{{
                      a.resumo ? t('tarefas.resumo', a.resumo) : t('tarefas.nada_conferido')
                    }}</span>
                  </span>
                </span>
              </li>
            } @empty {
              <li class="suave">{{ t('turmas.sem_alunos') }}</li>
            }
          </ul>
        </section>

        <section class="cartao pilha">
          <h2>{{ t('tarefas.passadas') }} ({{ d.tarefas.length }})</h2>
          <ul class="tarefas">
            @for (x of d.tarefas; track x.data) {
              <li>
                <cca-dia [data]="x.data" />
                <div class="corpo">
                  <strong class="texto">{{ x.texto }}</strong>
                  <span class="suave"
                    >{{ x.data | dataLocal }}
                    @if (variosLivros()) {
                      · {{ x.livro }}
                    }
                  </span>
                  @if (x.conferida) {
                    <details>
                      <summary>{{ t('tarefas.resumo', x) }}</summary>
                      <ul class="itens">
                        @for (a of x.alunos; track a.id) {
                          <li>
                            <span>
                              {{ a.nome }}
                              @if (a.faltou) {
                                <span class="suave">{{ t('tarefas.faltou_conferencia') }}</span>
                              }
                            </span>
                            @if (a.situacao; as s) {
                              <cca-etiqueta [tom]="tom[s]">{{ t('tarefas.' + s) }}</cca-etiqueta>
                            } @else {
                              <cca-etiqueta>{{ t('tarefas.sem_marca') }}</cca-etiqueta>
                            }
                          </li>
                        }
                      </ul>
                    </details>
                  } @else {
                    <span class="acoes">
                      @if (x.aulaSeguinte) {
                        <cca-etiqueta tom="aviso">{{ t('tarefas.sem_marca') }}</cca-etiqueta>
                        @if (d.podeConferir) {
                          <a
                            mat-stroked-button
                            [routerLink]="['/frequencia', d.id, x.aulaSeguinte]"
                            [attr.aria-label]="t('tarefas.conferir') + ': ' + (x.data | dataLocal)"
                            >{{ t('tarefas.conferir') }}</a
                          >
                        }
                      } @else {
                        <cca-etiqueta>{{ t('tarefas.espera') }}</cca-etiqueta>
                      }
                    </span>
                  }
                </div>
              </li>
            } @empty {
              <li class="suave">{{ t('tarefas.nenhuma_passada') }}</li>
            }
          </ul>
        </section>
      } @else if (pagina.isLoading()) {
        <cca-estado tipo="carregando" />
      } @else {
        <cca-estado tipo="erro"
          ><button mat-stroked-button (click)="pagina.reload()">
            {{ t('acoes.tentar_de_novo') }}
          </button></cca-estado
        >
      }
    </ng-container>
  `,
  styles: `
    .tarefas {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .tarefas > li {
      display: flex;
      align-items: flex-start;
      gap: 16px;
      padding: 16px 0;
      border-top: 1px solid var(--linha);
    }
    .corpo {
      display: grid;
      flex: 1;
      gap: 6px;
      align-content: start;
      min-width: 0;
    }
    .texto {
      white-space: pre-line;
      overflow-wrap: anywhere;
    }
    summary {
      padding: 10px 0;
      font-weight: 600;
      cursor: pointer;
    }
  `,
})
export class TarefasDeUmaTurma {
  private readonly servico = inject(FrequenciaService);
  readonly turmaId = input.required<string>();
  protected readonly tom = TOM_ENTREGA;
  protected readonly pagina = resource({
    params: () => Number(this.turmaId()),
    loader: ({ params }) => this.servico.tarefas(params),
  });
  protected readonly dados = computed(() =>
    this.pagina.hasValue() ? this.pagina.value() : undefined,
  );
  protected readonly variosLivros = computed(
    () => new Set(this.dados()?.tarefas.map((x) => x.livro)).size > 1,
  );
}
