import { Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { Estado } from '../../shared/estado';
import { FiltroRapido, OpcaoFiltro } from '../../shared/filtro-rapido';
import { hojeIso } from '../../shared/formatos';
import { TurmaResumo } from '../turmas/modelos';
import { CartaoAula } from './cartao-aula';
import { aulasDe, diasComAula, emLinhas } from './organizar';
import { TabelaAulas } from './tabela-aulas';

const VISOES = ['semana', 'dia', 'professores'] as const;
type Visao = (typeof VISOES)[number];

/** Para quem acompanha a escola toda: muitas aulas no mesmo horário, sem cobrir nenhuma. */
@Component({
  selector: 'cca-todas-as-aulas',
  imports: [CartaoAula, Estado, FiltroRapido, RouterLink, TabelaAulas, TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
      <div class="topo">
        <cca-filtro-rapido
          [rotulo]="t('turmas.visao')"
          [opcoes]="visoes()"
          [ativo]="ativa()"
          (escolher)="ir({ visao: $event })"
        />
        <ul class="legenda">
          @for (x of idiomas(); track x; let primeiro = $first) {
            <li [class.outro]="!primeiro">{{ x }}</li>
          }
        </ul>
      </div>
      @if (!aulas().length) {
        <cca-estado
          tipo="vazio"
          [mensagem]="t(semHorario().length ? 'horarios.so_sem_horario' : 'horarios.vazio')"
        />
      } @else if (ativa() === 'dia') {
        <cca-filtro-rapido
          [rotulo]="t('equipe.dia')"
          [opcoes]="opcoesDia()"
          [ativo]="'' + diaAtivo()"
          (escolher)="ir({ dia: $event })"
        />
        @for (h of horasDoDia(); track h.id) {
          <section>
            <h2>
              {{ h.id }}
              <span class="suave">{{ t('horarios.turmas_n', { n: h.dias[0].length }) }}</span>
            </h2>
            <div class="cartoes">
              @for (a of h.dias[0]; track a.item.id) {
                <cca-cartao-aula
                  [aula]="a"
                  [outroIdioma]="a.item.idioma !== idiomas()[0]"
                  [comLivro]="true"
                />
              }
            </div>
          </section>
        } @empty {
          <cca-estado tipo="vazio" [mensagem]="t('horarios.sem_aulas')" />
        }
      } @else {
        <cca-tabela-aulas
          [por]="ativa() === 'professores' ? 'professores' : 'semana'"
          [dias]="dias()"
          [linhas]="linhas()"
          [idioma]="idiomas()[0]"
        />
      }
      @if (semHorario().length) {
        <details>
          <summary>{{ t('horarios.sem_horario', { n: semHorario().length }) }}</summary>
          <p class="suave">{{ t('horarios.sem_horario_ajuda') }}</p>
          <div class="acoes">
            @for (x of semHorario(); track x.id) {
              <a class="ir" [routerLink]="['/turmas', x.id]">{{ x.nome }} · {{ x.professor }}</a>
            }
          </div>
        </details>
      }
    </ng-container>
  `,
  styles: `
    :host {
      display: grid;
      gap: 20px;
    }
    :host > * {
      min-width: 0;
    }
    .legenda {
      display: flex;
      flex-wrap: wrap;
      gap: 6px 16px;
      margin: 0;
      padding: 0;
      list-style: none;
      font-size: 0.875rem;
    }
    .legenda li::before {
      content: '';
      display: inline-block;
      width: 12px;
      height: 12px;
      margin-right: 6px;
      border-radius: 3px;
      background: var(--primaria);
      vertical-align: -1px;
    }
    .legenda .outro::before {
      background: var(--marca);
    }
    h2 {
      margin: 0 0 8px;
      padding-bottom: 4px;
      border-bottom: 2px solid var(--linha);
      font-size: 1.125rem;
    }
    h2 .suave {
      margin-left: 8px;
      font-size: 0.875rem;
      font-weight: 400;
    }
    .cartoes {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 200px), 1fr));
      gap: 8px;
    }
    summary {
      min-height: 28px;
      font-weight: 600;
      cursor: pointer;
    }
  `,
})
export class TodasAsAulas {
  private readonly router = inject(Router);
  private readonly t = inject(TranslocoService);
  private readonly traducao = toSignal(this.t.selectTranslation());

  /** Já filtradas. */
  readonly turmas = input.required<TurmaResumo[]>();
  readonly idiomas = input.required<string[]>();
  readonly visao = input<string>();
  readonly dia = input<string>();
  /** Um professor, uma turma ou um aluno: abre na semana, que mostra tudo dele. */
  readonly deUmSo = input(false);
  /** Em tela estreita, a semana inteira fica longa: começa pelo dia. */
  private readonly estreita = matchMedia('(max-width: 1199px)').matches;

  protected readonly ativa = computed((): Visao => {
    const pedida = VISOES.find((v) => v === this.visao());
    return pedida ?? (this.estreita && !this.deUmSo() ? 'dia' : 'semana');
  });
  protected readonly visoes = computed((): OpcaoFiltro[] => {
    this.traducao();
    return VISOES.map((id) => ({ id, rotulo: this.t.translate(`horarios.${id}`) }));
  });
  protected readonly aulas = computed(() => aulasDe(this.turmas()));
  protected readonly semHorario = computed(() => this.turmas().filter((t) => !t.horarios.length));
  protected readonly dias = computed(() => diasComAula(this.aulas()));
  protected readonly linhas = computed(() => {
    if (this.ativa() !== 'professores') return emLinhas(this.aulas(), this.dias(), (a) => a.inicio);
    return emLinhas(this.aulas(), this.dias(), (a) => a.item.professor).sort((x, y) =>
      x.id.localeCompare(y.id, 'pt-BR'),
    );
  });
  /** O dia pedido, hoje ou, no domingo e quando não há aula no sábado, segunda. */
  protected readonly diaAtivo = computed(() => {
    const dia = Number(this.dia()) || new Date(`${hojeIso()}T12:00:00`).getDay();
    return this.dias().includes(dia) ? dia : 1;
  });
  protected readonly opcoesDia = computed((): OpcaoFiltro[] => {
    this.traducao();
    return this.dias().map((d) => ({
      id: String(d),
      rotulo: this.t.translate<string>(`${this.estreita ? 'dias_curtos' : 'dias'}.${d}`),
      n: this.aulas().filter((a) => a.dia === d).length,
    }));
  });
  protected readonly horasDoDia = computed(() =>
    emLinhas(
      this.aulas().filter((a) => a.dia === this.diaAtivo()),
      [this.diaAtivo()],
      (a) => a.inicio,
    ),
  );

  protected ir(queryParams: Record<string, string>): void {
    void this.router.navigate([], {
      queryParams,
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
}
