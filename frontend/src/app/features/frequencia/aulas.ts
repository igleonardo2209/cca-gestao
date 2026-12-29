import { Component, computed, inject, input, resource } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { mdiChevronRight } from '@mdi/js';
import { SessaoService } from '../../core/sessao.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Campo } from '../../shared/campo';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { DataLocalPipe, hojeIso, validaPassado } from '../../shared/formatos';
import { HorariosPipe } from '../../shared/horarios';
import { Icone } from '../../shared/icone';
import { intervalo } from '../andamento/modelos';
import { Dia } from '../planejamento/dia';
import { temTarefa } from './tarefas';
import { FrequenciaService } from './frequencia.service';

@Component({
  imports: [
    CabecalhoPagina,
    Campo,
    DataLocalPipe,
    Dia,
    Estado,
    Etiqueta,
    HorariosPipe,
    Icone,
    MatButtonModule,
    ReactiveFormsModule,
    RouterLink,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      @if (dados()) {
        @let d = dados()!;
        <cca-cabecalho-pagina
          [titulo]="t('frequencia.aulas_de', { nome: d.nome })"
          [descricao]="(d.horarios | horarios) ?? ''"
        >
          @if (podeTurma) {
            <a mat-stroked-button [routerLink]="['/turmas', d.id]">{{ t('tarefas.ver_turma') }}</a>
          }
          <a mat-stroked-button routerLink="/frequencia">{{ t('frequencia.voltar') }}</a>
        </cca-cabecalho-pagina>
        @if (d.podeRegistrar) {
          <section class="cartao pilha">
            <h2>{{ t('frequencia.registrar') }}</h2>
            <form class="data" [formGroup]="form" (ngSubmit)="abrir()" novalidate>
              <cca-campo rotulo="frequencia.data" tipo="date" [controle]="data" />
              <button mat-flat-button>{{ t('frequencia.abrir') }}</button>
            </form>
          </section>
        }
        <section class="cartao pilha">
          <h2>{{ t('frequencia.aulas_dadas') }} ({{ d.aulas.length }})</h2>
          <ul class="linhas quadros">
            @for (a of d.aulas; track a.data) {
              <li>
                <a [routerLink]="[a.data]">
                  <cca-dia [data]="a.data" />
                  <span class="texto">
                    <strong>{{ a.conteudo || t('frequencia.sem_conteudo') }}</strong>
                    @if (a.paginas) {
                      <span class="suave">{{
                        t('andamento.paginas', { n: intervalo(a.paginas) })
                      }}</span>
                    }
                    @if (temTarefa(a)) {
                      <span class="suave"
                        >{{ t('tarefas.titulo') }}:
                        @if (a.tarefaPaginas; as p) {
                          {{
                            t(p.de === p.ate ? 'tarefas.pagina_n' : 'tarefas.paginas_n', {
                              n: intervalo(p),
                            })
                          }}
                        }
                        {{ a.tarefa }}</span
                      >
                    }
                    <span class="suave">{{ t('frequencia.contagem', a) }}</span>
                    <span class="suave">{{ a.data | dataLocal }} · {{ a.por }}</span>
                    @if (a.correcaoPendente) {
                      <cca-etiqueta tom="aviso">{{
                        t('frequencia.correcao_pendente')
                      }}</cca-etiqueta>
                    }
                  </span>
                  <cca-icone [desenho]="seta" />
                </a>
              </li>
            } @empty {
              <li class="suave">{{ t('frequencia.sem_aulas') }}</li>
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
    .data {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 12px;
      align-items: flex-start;
    }
    .data cca-campo {
      flex: 0 1 240px;
      width: auto;
    }
    .data button {
      margin-top: 6px;
    }
  `,
})
export class AulasDeUmaTurma {
  private readonly servico = inject(FrequenciaService);
  private readonly router = inject(Router);
  readonly turmaId = input.required<string>();
  protected readonly podeTurma = inject(SessaoService).pode('turmas:ver');
  protected readonly intervalo = intervalo;
  protected readonly temTarefa = temTarefa;
  protected readonly seta = mdiChevronRight;
  protected readonly data = new FormControl(hojeIso(), {
    nonNullable: true,
    validators: [Validators.required, validaPassado],
  });
  /** Sem um grupo, o Angular não trata o envio e o navegador recarrega a página. */
  protected readonly form = new FormGroup({ data: this.data });
  protected readonly pagina = resource({
    params: () => Number(this.turmaId()),
    loader: ({ params }) => this.servico.aulas(params),
  });
  protected readonly dados = computed(() =>
    this.pagina.hasValue() ? this.pagina.value() : undefined,
  );

  protected abrir(): void {
    this.data.markAsTouched();
    if (this.data.valid)
      void this.router.navigate(['/frequencia', this.turmaId(), this.data.value]);
  }
}
