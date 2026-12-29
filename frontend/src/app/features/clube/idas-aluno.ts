import { Component, computed, inject, input, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { TranslocoDirective } from '@jsverse/transloco';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { DataLocalPipe } from '../../shared/formatos';
import { ClubeService } from './clube.service';

const PRIMEIRAS = 5;

/** Os encontros a que o aluno foi, na ficha dele. Some quando não foi a nenhum. */
@Component({
  selector: 'cca-idas-aluno',
  imports: [DataLocalPipe, Estado, Etiqueta, MatButtonModule, TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
      @if (pagina.error()) {
        <cca-estado tipo="erro"
          ><button mat-stroked-button type="button" (click)="pagina.reload()">
            {{ t('acoes.tentar_de_novo') }}
          </button></cca-estado
        >
      } @else if (idas().length) {
        <section class="cartao pilha" aria-labelledby="titulo-clube">
          <h2 id="titulo-clube">{{ t('modulos.clube') }} ({{ idas().length }})</h2>
          <ul class="itens">
            @for (x of tudo() ? idas() : idas().slice(0, primeiras); track x.id) {
              <li>
                <div>
                  <strong>{{ x.data | dataLocal }}</strong>
                  <span class="suave"
                    >{{ x.turma }}
                    @if (x.tema) {
                      · {{ x.tema }}
                    }
                  </span>
                </div>
                @if (x.venceu) {
                  <cca-etiqueta tom="sucesso">{{ t('clube.venceu') }}</cca-etiqueta>
                }
              </li>
            }
          </ul>
          @if (!tudo() && idas().length > primeiras) {
            <div>
              <button mat-stroked-button type="button" (click)="tudo.set(true)">
                {{ t('reposicoes.mais') }}
              </button>
            </div>
          }
        </section>
      }
    </ng-container>
  `,
})
export class IdasAluno {
  private readonly servico = inject(ClubeService);
  readonly alunoId = input.required<number>();
  protected readonly primeiras = PRIMEIRAS;
  protected readonly tudo = signal(false);
  protected readonly pagina = resource({
    params: () => this.alunoId(),
    loader: ({ params }) => this.servico.doAluno(params),
  });
  protected readonly idas = computed(() => (this.pagina.hasValue() ? this.pagina.value() : []));
}
