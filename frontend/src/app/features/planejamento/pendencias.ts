import { Component, inject, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { SessaoService } from '../../core/sessao.service';
import { Estado } from '../../shared/estado';
import { DataAulaPipe } from '../frequencia/data-aula';
import { PlanejamentoService } from './planejamento.service';

/** Aulas próximas sem planejamento e ajustes pedidos. Fica na página inicial e no módulo. */
@Component({
  selector: 'cca-pendencias-plano',
  imports: [DataAulaPipe, Estado, MatButtonModule, RouterLink, TranslocoDirective],
  template: `
    <section class="cartao pilha" *transloco="let t" aria-labelledby="pendencias-plano">
      <h2 id="pendencias-plano">{{ t('planejamento.pendencias') }}</h2>
      @if (pagina.hasValue()) {
        @let d = pagina.value();
        @if (d.ajustes.length) {
          <div>
            <h3>{{ t('planejamento.ajustes') }}</h3>
            <ul class="itens">
              @for (a of d.ajustes; track a.turmaId + a.data) {
                <li>
                  <span>
                    <a [routerLink]="['/planejamento', a.turmaId, a.data]"
                      >{{ a.turma }}, {{ a.data | dataAula }}</a
                    >
                    @if (todas) {
                      <span class="suave">{{ a.professor }}</span>
                    }
                  </span>
                </li>
              }
            </ul>
          </div>
        }
        @if (d.faltam.length) {
          <div>
            <h3>{{ t('planejamento.sem_plano') }}</h3>
            <p class="suave">{{ t('planejamento.sem_plano_ajuda', { n: d.dias }) }}</p>
            <ul class="itens">
              @for (f of d.faltam; track $index) {
                <li>
                  <span>
                    <strong>
                      @if (f.emoji) {
                        <span aria-hidden="true">{{ f.emoji }} </span>
                      }
                      {{ f.turma }}</strong
                    >
                    @if (todas) {
                      <span class="suave">{{ f.professor }}</span>
                    }
                    <span class="datas">
                      @for (data of f.datas; track data) {
                        @if (podeEditar) {
                          <a
                            [routerLink]="['/planejamento', f.turmaId, data]"
                            [attr.aria-label]="
                              t('planejamento.planejar') + ': ' + f.turma + ', ' + (data | dataAula)
                            "
                            >{{ data | dataAula }}</a
                          >
                        } @else {
                          <span>{{ data | dataAula }}</span>
                        }
                      }
                    </span>
                  </span>
                </li>
              }
            </ul>
          </div>
        }
        @if (!d.ajustes.length && !d.faltam.length) {
          <p>{{ t('planejamento.em_dia', { n: d.dias }) }}</p>
        }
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
    .datas {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 16px;
      margin-top: 4px;
    }
    .datas a {
      padding: 4px 0;
    }
  `,
})
export class PendenciasDePlano {
  private readonly servico = inject(PlanejamentoService);
  private readonly sessao = inject(SessaoService);
  protected readonly todas = this.sessao.alcancaTodos('planejamento:ver');
  protected readonly podeEditar = this.sessao.pode('planejamento:editar');
  protected readonly pagina = resource({ loader: () => this.servico.pendencias() });
}
