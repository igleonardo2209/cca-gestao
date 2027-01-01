import { Component, computed, inject, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { mdiChevronRight } from '@mdi/js';
import { TranslocoDirective } from '@jsverse/transloco';
import { SessaoService } from '../../core/sessao.service';
import { Estado } from '../../shared/estado';
import { Icone } from '../../shared/icone';
import { Recorte, VerMais } from '../../shared/ver-mais';
import { Dia } from './dia';
import { PlanejamentoService } from './planejamento.service';
import { SeloTurma } from './selo-turma';

/** Aulas próximas sem planejamento e ajustes pedidos. Fica na página inicial e no módulo. */
@Component({
  selector: 'cca-pendencias-plano',
  imports: [
    Dia,
    Estado,
    Icone,
    MatButtonModule,
    RouterLink,
    SeloTurma,
    TranslocoDirective,
    VerMais,
  ],
  template: `
    <section class="cartao pilha" *transloco="let t" aria-labelledby="pendencias-plano">
      <h2 id="pendencias-plano">{{ t('planejamento.pendencias') }}</h2>
      @if (pagina.hasValue()) {
        @let d = pagina.value();
        @if (d.ajustes.length) {
          <div class="bloco">
            <h3>{{ t('planejamento.ajustes') }}</h3>
            <ul #pedidos class="blocos">
              @for (a of ajustes.visiveis(); track a.turmaId + a.data) {
                <li>
                  <a class="quadro ajuste" [routerLink]="['/planejamento', a.turmaId, a.data]">
                    <cca-dia [data]="a.data" />
                    <span class="nome">
                      <strong>{{ a.turma }}</strong>
                      <span class="suave">{{ todas ? a.professor : a.livro }}</span>
                    </span>
                    <cca-icone class="seta" [desenho]="seta" />
                  </a>
                </li>
              }
            </ul>
            <cca-ver-mais [de]="ajustes" [titulo]="t('planejamento.ajustes')" [alvo]="pedidos" />
          </div>
        }
        @if (d.faltam.length) {
          <div class="bloco">
            <div>
              <h3>{{ t('planejamento.sem_plano') }}</h3>
              <p class="suave">{{ t('planejamento.sem_plano_ajuda', { n: d.dias }) }}</p>
            </div>
            <ul #semPlano class="blocos">
              @for (f of faltam.visiveis(); track $index) {
                <li class="quadro turma">
                  <div class="quem">
                    <cca-selo-turma [emoji]="f.emoji" [nome]="f.turma" />
                    <span class="nome">
                      <strong>{{ f.turma }}</strong>
                      @if (todas) {
                        <span class="suave">{{ f.professor }}</span>
                      }
                    </span>
                  </div>
                  <div class="datas">
                    @for (data of f.datas; track data) {
                      @if (f.podePlanejar) {
                        <a [routerLink]="['/planejamento', f.turmaId, data]"
                          ><span class="so-leitor"
                            >{{ t('planejamento.planejar') }}: {{ f.turma }}, </span
                          ><cca-dia [data]="data"
                        /></a>
                      } @else {
                        <cca-dia [data]="data" />
                      }
                    }
                  </div>
                </li>
              }
            </ul>
            <cca-ver-mais [de]="faltam" [titulo]="t('planejamento.sem_plano')" [alvo]="semPlano" />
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
    .bloco {
      display: grid;
      gap: 12px;
    }
    .bloco p {
      margin: 0;
    }
    cca-ver-mais {
      margin-top: 2px;
    }
    .blocos {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr));
      gap: 12px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .quadro {
      padding: 12px;
      border: 1px solid var(--linha);
      border-radius: 12px;
      color: var(--texto);
    }
    .ajuste,
    .quem {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .ajuste {
      height: 100%;
      box-sizing: border-box;
      text-decoration: none;
      transition: background-color 0.15s;
    }
    .ajuste:hover {
      background: var(--realce);
    }
    .turma {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px;
    }
    .quem {
      flex: 1 1 150px;
    }
    .nome {
      flex: 1;
      min-width: 0;
      overflow-wrap: anywhere;
    }
    .nome .suave {
      display: block;
    }
    .seta {
      flex: none;
      color: var(--suave);
    }
    .datas {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    /* Contorno de botão: separa a data que abre algo da que só informa. */
    .datas a {
      border-radius: 12px;
      box-shadow: inset 0 0 0 1px var(--contorno);
      text-decoration: none;
      transition: box-shadow 0.15s;
    }
    .datas a cca-dia:not(.hoje) {
      background: none;
    }
    .datas a:hover {
      box-shadow: inset 0 0 0 2px var(--primaria);
    }
  `,
})
export class PendenciasDePlano {
  private readonly servico = inject(PlanejamentoService);
  private readonly sessao = inject(SessaoService);
  protected readonly seta = mdiChevronRight;
  protected readonly todas = this.sessao.alcancaTodos('planejamento:ver');
  protected readonly pagina = resource({ loader: () => this.servico.pendencias() });
  private readonly dados = computed(() =>
    this.pagina.hasValue() ? this.pagina.value() : undefined,
  );
  protected readonly ajustes = new Recorte(
    () => this.dados()?.ajustes ?? [],
    () => 4,
  );
  protected readonly faltam = new Recorte(
    () => this.dados()?.faltam ?? [],
    () => 4,
  );
}
