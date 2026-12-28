import { Component, computed, inject, input, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { SessaoService } from '../../core/sessao.service';
import { Anexos } from '../../shared/anexos';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { ConfirmacaoService } from '../../shared/confirmacao';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { DataLocalPipe } from '../../shared/formatos';
import { CalendarioService } from './calendario.service';
import { semAula } from './modelos';

@Component({
  imports: [
    Anexos,
    CabecalhoPagina,
    DataLocalPipe,
    Estado,
    Etiqueta,
    MatButtonModule,
    RouterLink,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      @if (evento(); as e) {
        <cca-cabecalho-pagina [titulo]="e.titulo" [descricao]="t('calendario.' + e.tipo)">
          <a mat-stroked-button routerLink="/calendario" queryParamsHandling="preserve">{{
            t('calendario.voltar')
          }}</a>
          @if (podeEditar) {
            <button mat-stroked-button type="button" [disabled]="ocupado()" (click)="excluir()">
              {{ t('calendario.excluir') }}
            </button>
            <a mat-flat-button routerLink="editar" queryParamsHandling="preserve">{{
              t('calendario.editar')
            }}</a>
          }
        </cca-cabecalho-pagina>
        <section class="cartao pilha">
          <div class="situacao">
            <cca-etiqueta>{{
              t(e.geral ? 'calendario.geral' : 'calendario.de_turma')
            }}</cca-etiqueta>
            @if (semAula(e.tipo)) {
              <cca-etiqueta tom="erro">{{ t('calendario.sem_aula') }}</cca-etiqueta>
            }
          </div>
          <dl class="dados">
            <div>
              <dt>{{ t('calendario.quando') }}</dt>
              <dd>
                {{ e.inicio | dataLocal }}
                @if (e.fim !== e.inicio) {
                  – {{ e.fim | dataLocal }}
                }
              </dd>
            </div>
            <div>
              <dt>{{ t('calendario.horario') }}</dt>
              <dd>
                {{ e.horaInicio ? e.horaInicio + '–' + e.horaFim : t('calendario.dia_inteiro') }}
              </dd>
            </div>
            <div>
              <dt>{{ t('calendario.registrado') }}</dt>
              <dd>{{ e.por }}, {{ e.em | dataLocal }}</dd>
            </div>
          </dl>
          @if (e.descricao) {
            <p class="descricao">{{ e.descricao }}</p>
          }
        </section>
        @if (!e.geral) {
          <section class="cartao pilha">
            <h2>{{ t('modulos.turmas') }}</h2>
            <div class="situacao">
              @for (x of e.turmas; track x.id) {
                <a class="ir" [routerLink]="['/turmas', x.id]"
                  ><span aria-hidden="true">{{ x.emoji }}</span
                  >{{ x.nome }}</a
                >
              }
            </div>
          </section>
        }
        @if (e.anexos.length) {
          <section class="cartao pilha">
            <h2>{{ t('anexos.titulo') }}</h2>
            <cca-anexos [anexos]="e.anexos" />
          </section>
        }
      } @else if (pagina.isLoading()) {
        <cca-estado tipo="carregando" />
      } @else {
        <cca-estado tipo="erro"
          ><button mat-stroked-button type="button" (click)="pagina.reload()">
            {{ t('acoes.tentar_de_novo') }}
          </button></cca-estado
        >
      }
    </ng-container>
  `,
  styles: `
    .descricao {
      max-width: 75ch;
      white-space: pre-line;
      overflow-wrap: anywhere;
    }
  `,
})
export class PaginaEvento {
  private readonly servico = inject(CalendarioService);
  private readonly avisos = inject(AvisosService);
  private readonly confirmacao = inject(ConfirmacaoService);
  private readonly router = inject(Router);
  protected readonly podeEditar = inject(SessaoService).pode('calendario:editar');
  readonly id = input.required<string>();
  protected readonly semAula = semAula;
  protected readonly ocupado = signal(false);
  protected readonly pagina = resource({
    params: () => Number(this.id()),
    loader: ({ params }) => this.servico.obter(params),
  });
  protected readonly evento = computed(() =>
    this.pagina.hasValue() ? this.pagina.value() : undefined,
  );

  protected async excluir(): Promise<void> {
    const sim = await this.confirmacao.perguntar({
      titulo: 'calendario.excluir_titulo',
      texto: 'calendario.excluir_texto',
      confirmar: 'calendario.excluir',
      dados: { titulo: this.evento()!.titulo },
    });
    if (!sim || this.ocupado()) return;
    this.ocupado.set(true);
    try {
      await this.servico.excluir(Number(this.id()));
      this.avisos.sucesso('calendario.excluido');
      await this.router.navigate(['/calendario'], { queryParamsHandling: 'preserve' });
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupado.set(false);
    }
  }
}
