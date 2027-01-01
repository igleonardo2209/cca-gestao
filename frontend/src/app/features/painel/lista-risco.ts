import { Component, computed, inject, input, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { mdiAccountAlert, mdiChevronRight } from '@mdi/js';
import { PreferenciasService } from '../../core/preferencias.service';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { Icone } from '../../shared/icone';
import { Recorte, VerMais } from '../../shared/ver-mais';
import { PercentualPipe } from '../frequencia/percentual';
import { AlunoEmRisco, Motivo, MOTIVOS, TOM_MOTIVO } from './modelos';
import { PainelService } from './painel.service';

/** Alunos que pedem atenção: no dashboard, na turma ou na ficha de um aluno só. */
@Component({
  selector: 'cca-lista-risco',
  imports: [
    Estado,
    Etiqueta,
    Icone,
    MatButtonModule,
    PercentualPipe,
    RouterLink,
    TranslocoDirective,
    VerMais,
  ],
  template: `
    <ng-container *transloco="let t">
      @if (!some()) {
        <section class="cartao pilha">
          <div class="topo">
            <h2>{{ t(titulo()) }}</h2>
            @if (limite() && lista().length) {
              <a
                mat-stroked-button
                routerLink="/alunos/em-risco"
                [queryParams]="{ motivo: motivos().length === 1 ? motivos()[0] : null }"
                >{{ t('painel.ver_todos', { n: lista().length })
                }}<span class="so-leitor">: {{ t(titulo()) }}</span></a
              >
            }
          </div>
          @if (dados.isLoading()) {
            <cca-estado tipo="carregando" />
          } @else if (dados.error()) {
            <cca-estado tipo="erro"
              ><button mat-stroked-button type="button" (click)="dados.reload()">
                {{ t('acoes.tentar_de_novo') }}
              </button></cca-estado
            >
          } @else {
            <ul #alunos class="linhas quadros">
              @for (a of recorte.visiveis(); track a.alunoId + '-' + a.turmaId) {
                <li>
                  <a [routerLink]="destino(a)">
                    <span class="selo"><cca-icone [desenho]="pessoa" /></span>
                    <span class="texto">
                      <strong>{{ alunoId() ? a.turma : a.nome }}</strong>
                      <span class="suave">{{ detalhe(a) }}</span>
                      <span class="situacao">
                        @for (m of a.motivos; track m) {
                          <cca-etiqueta [tom]="tons[m]"
                            >{{ t('riscos.' + m) }}
                            @if (m === 'FREQUENCIA') {
                              {{ a.frequencia | percentual }}
                            } @else if (m === 'MEDIA') {
                              {{ a.media?.toLocaleString(idioma()) }}
                            }
                          </cca-etiqueta>
                        }
                      </span>
                    </span>
                    <cca-icone [desenho]="seta" />
                  </a>
                </li>
              } @empty {
                <li class="suave">{{ t('riscos.nenhum') }}</li>
              }
            </ul>
            <cca-ver-mais [de]="recorte" [titulo]="t(titulo())" [alvo]="alunos" />
          }
        </section>
      }
    </ng-container>
  `,
  styles: `
    @media (max-width: 399px) {
      .selo {
        display: none;
      }
    }
    .selo cca-icone {
      color: var(--azul);
    }
    :host:empty {
      display: none;
    }
    .texto {
      display: grid;
      gap: 4px;
    }
  `,
})
export class ListaRisco {
  private readonly preferencias = inject(PreferenciasService).atual;
  private readonly servico = inject(PainelService);
  readonly titulo = input('riscos.titulo');
  readonly alunoId = input<number>();
  readonly turmaId = input<number>();
  readonly motivos = input<readonly Motivo[]>(MOTIVOS);
  /** Quantos aparecem antes do "Ver mais"; sem limite, todos, e a seção some quando não há nenhum. */
  readonly limite = input(0);

  protected readonly idioma = computed(() => this.preferencias().idioma);
  protected readonly pessoa = mdiAccountAlert;
  protected readonly seta = mdiChevronRight;
  protected readonly tons = TOM_MOTIVO;
  protected readonly dados = resource({
    params: () => ({
      ...(this.alunoId() && { aluno: this.alunoId() }),
      ...(this.turmaId() && { turma: this.turmaId() }),
    }),
    loader: ({ params }) => this.servico.riscos(params),
  });
  protected readonly lista = computed(() =>
    (this.dados.hasValue() ? this.dados.value() : [])
      .map((a) => ({ ...a, motivos: a.motivos.filter((m) => this.motivos().includes(m)) }))
      .filter((a) => a.motivos.length),
  );
  protected readonly recorte = new Recorte(this.lista, () => this.limite() || Infinity);
  protected readonly some = computed(
    () => !this.limite() && !this.dados.error() && !this.lista().length,
  );

  protected detalhe(a: AlunoEmRisco): string {
    if (this.alunoId()) return a.professor;
    return this.turmaId() ? a.codigo : `${a.turma} · ${a.professor}`;
  }
  /** Na ficha do aluno, leva às notas; nas outras telas, à ficha. */
  protected destino(a: AlunoEmRisco): (string | number)[] {
    if (!this.alunoId()) return ['/alunos', a.alunoId];
    return a.motivos.every((m) => m === 'FREQUENCIA')
      ? ['/frequencia', a.turmaId]
      : ['/avaliacoes', a.turmaId, 'boletim', a.alunoId];
  }
}
