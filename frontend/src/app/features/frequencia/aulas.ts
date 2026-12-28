import { Component, computed, inject, input, resource } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Campo } from '../../shared/campo';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { hojeIso, validaPassado } from '../../shared/formatos';
import { HorariosPipe } from '../../shared/horarios';
import { DataAulaPipe } from './data-aula';
import { FrequenciaService } from './frequencia.service';

@Component({
  imports: [
    CabecalhoPagina,
    Campo,
    DataAulaPipe,
    Estado,
    Etiqueta,
    HorariosPipe,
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
          <a mat-stroked-button routerLink="/frequencia">{{ t('frequencia.voltar') }}</a>
        </cca-cabecalho-pagina>
        @if (d.podeRegistrar) {
          <section class="cartao pilha">
            <h2>{{ t('frequencia.registrar') }}</h2>
            <form class="data" (ngSubmit)="abrir()" novalidate>
              <cca-campo rotulo="frequencia.data" tipo="date" [controle]="data" />
              <button mat-flat-button>{{ t('frequencia.abrir') }}</button>
            </form>
          </section>
        }
        <section class="cartao pilha">
          <h2>{{ t('frequencia.aulas_dadas') }} ({{ d.aulas.length }})</h2>
          <ul class="itens">
            @for (a of d.aulas; track a.data) {
              <li>
                <span>
                  <a [routerLink]="[a.data]">{{ a.data | dataAula }}</a>
                  <span class="suave">{{ a.conteudo || t('frequencia.sem_conteudo') }}</span>
                  <span class="suave">{{ t('frequencia.contagem', a) }} · {{ a.por }}</span>
                </span>
                @if (a.correcaoPendente) {
                  <cca-etiqueta tom="aviso">{{ t('frequencia.correcao_pendente') }}</cca-etiqueta>
                }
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
  protected readonly data = new FormControl(hojeIso(), {
    nonNullable: true,
    validators: [Validators.required, validaPassado],
  });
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
