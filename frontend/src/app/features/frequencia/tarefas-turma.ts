import { Component, computed, inject, input, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { Avatar } from '../../shared/avatar';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { DataLocalPipe } from '../../shared/formatos';
import { Dia } from '../planejamento/dia';
import { FrequenciaService } from './frequencia.service';
import { TOM_ENTREGA } from './tarefas';
import { TextoTarefa } from './texto-tarefa';

const RECENTES = 5;

/** Histórico das tarefas de casa, na ficha da turma: por aluno e por tarefa. */
@Component({
  selector: 'cca-tarefas-turma',
  imports: [
    Avatar,
    DataLocalPipe,
    Dia,
    Estado,
    Etiqueta,
    MatButtonModule,
    RouterLink,
    TextoTarefa,
    TranslocoDirective,
  ],
  template: `
    <section class="cartao pilha" aria-labelledby="titulo-tarefas" *transloco="let t">
      <h2 id="titulo-tarefas">{{ t('tarefas.varias') }}</h2>
      @if (dados(); as d) {
        @if (d.alunos.length) {
          <div>
            <h3>{{ t('tarefas.por_aluno') }}</h3>
            <p class="suave">{{ t('tarefas.por_aluno_ajuda', { livro: d.livro }) }}</p>
          </div>
          <ul class="itens">
            @for (a of d.alunos; track a.id) {
              <li>
                <span class="pessoa">
                  <cca-avatar [nome]="a.nome" dono="alunos" [id]="a.id" [foto]="a.foto" />
                  <span>
                    <strong>{{ a.nome }}</strong>
                    <span class="suave">{{
                      a.resumo ? t('tarefas.resumo', a.resumo) : t('tarefas.nada_conferido')
                    }}</span>
                  </span>
                </span>
              </li>
            }
          </ul>
        }
        <h3>{{ t('tarefas.passadas') }} ({{ d.tarefas.length }})</h3>
        <ul class="tarefas">
          @for (x of visiveis(); track x.data) {
            <li>
              <cca-dia [data]="x.data" />
              <div class="corpo">
                <cca-texto-tarefa [texto]="x.texto" [unidade]="x.unidade" [paginas]="x.paginas" />
                <span class="suave"
                  >{{ x.data | dataLocal }}
                  @if (variosLivros()) {
                    · {{ x.livro }}
                  }
                </span>
                @if (x.foraDaNota) {
                  <span class="suave">{{ t('tarefas.sem_unidade') }}</span>
                }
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
        @if (visiveis().length < d.tarefas.length) {
          <div>
            <button mat-stroked-button type="button" (click)="todas.set(true)">
              {{ t('tarefas.ver_todas', { n: d.tarefas.length }) }}
            </button>
          </div>
        }
      } @else if (pagina.isLoading()) {
        <cca-estado tipo="carregando" />
      } @else {
        <cca-estado tipo="erro"
          ><button mat-stroked-button (click)="pagina.reload()">
            {{ t('acoes.tentar_de_novo') }}
          </button></cca-estado
        >
      }
    </section>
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
    summary {
      width: fit-content;
      padding: 10px 16px;
      border: 1px solid var(--contorno);
      border-radius: 8px;
      color: var(--primaria);
      font-weight: 600;
      cursor: pointer;
    }
    summary:hover {
      background: var(--realce);
    }
    details ul {
      margin-top: 12px;
    }
  `,
})
export class TarefasTurma {
  private readonly servico = inject(FrequenciaService);
  readonly turmaId = input.required<number>();
  /** Quantos alunos a turma tem: quando muda, os totais são lidos de novo. */
  readonly alunos = input(0);
  protected readonly tom = TOM_ENTREGA;
  protected readonly pagina = resource({
    params: () => ({ id: this.turmaId(), alunos: this.alunos() }),
    loader: ({ params }) => this.servico.tarefas(params.id),
  });
  protected readonly dados = computed(() =>
    this.pagina.hasValue() ? this.pagina.value() : undefined,
  );
  protected readonly todas = signal(false);
  protected readonly visiveis = computed(() => {
    const lista = this.dados()?.tarefas ?? [];
    return this.todas() ? lista : lista.slice(0, RECENTES);
  });
  protected readonly variosLivros = computed(
    () => new Set(this.dados()?.tarefas.map((x) => x.livro)).size > 1,
  );
}
