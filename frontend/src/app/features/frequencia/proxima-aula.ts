import { Component, computed, inject, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { hojeIso } from '../../shared/formatos';
import { DataAulaPipe } from './data-aula';
import { FrequenciaService } from './frequencia.service';

/** Na página inicial do professor: a próxima aula, os encontros do Conversation Club e as que ficaram sem chamada. */
@Component({
  selector: 'cca-proxima-aula',
  imports: [DataAulaPipe, Estado, Etiqueta, MatButtonModule, RouterLink, TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
      <section class="cartao destaque">
        <h2>{{ t('frequencia.proxima') }}</h2>
        @if (aulas.isLoading()) {
          <cca-estado tipo="carregando" />
        } @else if (aulas.error()) {
          <cca-estado tipo="erro"
            ><button mat-stroked-button (click)="aulas.reload()">
              {{ t('acoes.tentar_de_novo') }}
            </button></cca-estado
          >
        } @else if (dados()?.proxima; as a) {
          <div class="topo">
            <div>
              <p class="turma">{{ a.turma }}</p>
              <p class="numero">{{ a.data | dataAula }}, {{ a.inicio }}–{{ a.fim }}</p>
              <p class="suave">{{ a.livro }} · {{ t('frequencia.n_alunos', { n: a.alunos }) }}</p>
              @if (a.agora || a.substituindo) {
                <p class="situacao">
                  @if (a.agora) {
                    <cca-etiqueta tom="sucesso">{{ t('frequencia.agora') }}</cca-etiqueta>
                  }
                  @if (a.substituindo) {
                    <cca-etiqueta tom="aviso">{{ t('horarios.substituindo') }}</cca-etiqueta>
                  }
                </p>
              }
            </div>
            <div class="acoes">
              @if (a.data === hoje) {
                <a mat-flat-button [routerLink]="['/frequencia', a.turmaId, a.data]">{{
                  t('frequencia.abrir')
                }}</a>
              } @else {
                <a mat-stroked-button [routerLink]="['/frequencia', a.turmaId, a.data]">{{
                  t('frequencia.ver_aula')
                }}</a>
              }
              <a mat-stroked-button [routerLink]="['/planejamento', a.turmaId, a.data]">{{
                t(a.planejada ? 'planejamento.ver' : 'planejamento.planejar_aula')
              }}</a>
            </div>
          </div>
        } @else {
          <p>{{ t('frequencia.sem_proxima') }}</p>
        }
      </section>
      @if (dados()?.clube?.length) {
        <section class="cartao destaque">
          <h2>{{ t('clube.seu') }}</h2>
          @for (e of dados()!.clube; track e.id) {
            <div class="topo">
              <div>
                <p class="turma">{{ e.tema || t('modulos.clube') }}</p>
                <p class="numero">{{ e.data | dataAula }}, {{ e.inicio }}–{{ e.fim }}</p>
                <p class="suave">{{ e.idioma }}</p>
                @if (e.agora || e.pendente || e.registrado) {
                  <p class="situacao">
                    @if (e.agora) {
                      <cca-etiqueta tom="sucesso">{{ t('frequencia.agora') }}</cca-etiqueta>
                    }
                    @if (e.pendente) {
                      <cca-etiqueta tom="aviso">{{ t('clube.falta_presenca') }}</cca-etiqueta>
                    }
                    @if (e.registrado) {
                      <cca-etiqueta tom="sucesso">{{
                        t(e.presentes === 1 ? 'clube.um_presente' : 'clube.n_presentes', {
                          n: e.presentes,
                        })
                      }}</cca-etiqueta>
                    }
                  </p>
                }
              </div>
              <div class="acoes">
                @let nome =
                  t('champions.abrir_clube') +
                  ': ' +
                  (e.tema ? e.tema + ', ' : '') +
                  (e.data | dataAula);
                @if (e.data <= hoje) {
                  <a
                    mat-flat-button
                    [routerLink]="['/conversation-club', e.id]"
                    [attr.aria-label]="nome"
                    >{{ t('champions.abrir_clube') }}</a
                  >
                } @else {
                  <a
                    mat-stroked-button
                    [routerLink]="['/conversation-club', e.id]"
                    [attr.aria-label]="nome"
                    >{{ t('champions.abrir_clube') }}</a
                  >
                }
              </div>
            </div>
          }
        </section>
      }
      @if (dados()?.reposicoes?.length) {
        <section class="cartao pilha">
          <div>
            <h2>{{ t('reposicoes.suas') }}</h2>
            <p class="suave">{{ t('reposicoes.suas_ajuda') }}</p>
          </div>
          <ul class="itens">
            @for (r of dados()!.reposicoes; track r.id) {
              <li>
                <span
                  ><strong>{{ r.aluno }}</strong>
                  <span class="suave"
                    >{{ r.data | dataAula }}, {{ r.inicio }}–{{ r.fim }} · {{ r.turma }}</span
                  ></span
                >
                <a
                  mat-stroked-button
                  routerLink="/frequencia/reposicoes"
                  [queryParams]="{ aluno: r.alunoId }"
                  [attr.aria-label]="t('reposicoes.abrir') + ': ' + r.aluno"
                  >{{ t('reposicoes.abrir') }}</a
                >
              </li>
            }
          </ul>
        </section>
      }
      @if (dados()?.semRegistro?.length) {
        <section class="cartao pilha">
          <div>
            <h2>{{ t('frequencia.sem_registro') }}</h2>
            <p class="suave">{{ t('frequencia.sem_registro_ajuda') }}</p>
          </div>
          <ul class="itens">
            @for (a of dados()!.semRegistro; track a.turmaId + a.data) {
              <li>
                <span
                  ><strong>{{ a.turma }}</strong>
                  <span class="suave"
                    >{{ a.data | dataAula }}, {{ a.inicio }}–{{ a.fim }}</span
                  ></span
                >
                <a
                  mat-stroked-button
                  [routerLink]="['/frequencia', a.turmaId, a.data]"
                  [attr.aria-label]="t('frequencia.registrar') + ': ' + a.turma"
                  >{{ t('frequencia.registrar') }}</a
                >
              </li>
            }
          </ul>
        </section>
      }
    </ng-container>
  `,
  styles: `
    :host {
      display: grid;
      gap: 20px;
    }
    .destaque {
      display: grid;
      gap: 12px;
      border-left: 4px solid var(--primaria);
    }
    .destaque .topo + .topo {
      padding-top: 12px;
      border-top: 1px solid var(--linha);
    }
    .turma {
      font-size: 1.375rem;
      font-weight: 700;
      line-height: 1.3;
    }
    .situacao {
      margin-top: 8px;
    }
  `,
})
export class ProximaAula {
  private readonly servico = inject(FrequenciaService);
  protected readonly hoje = hojeIso();
  protected readonly aulas = resource({ loader: () => this.servico.minhas() });
  protected readonly dados = computed(() =>
    this.aulas.hasValue() ? this.aulas.value() : undefined,
  );
}
