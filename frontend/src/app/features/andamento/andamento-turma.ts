import {
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  resource,
  signal,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { PreferenciasService } from '../../core/preferencias.service';
import { SessaoService } from '../../core/sessao.service';
import { Campo } from '../../shared/campo';
import { Estado } from '../../shared/estado';
import { DataLocalPipe } from '../../shared/formatos';
import { AndamentoService } from './andamento.service';
import { BarraPaginas } from './barra-paginas';
import { intervalo, intervalos, MAX_META, numero } from './modelos';

/** Andamento de uma turma no livro atual, com a meta de páginas por aula. */
@Component({
  selector: 'cca-andamento-turma',
  imports: [
    BarraPaginas,
    Campo,
    DataLocalPipe,
    Estado,
    MatButtonModule,
    ReactiveFormsModule,
    RouterLink,
    TranslocoDirective,
  ],
  template: `
    <section class="cartao pilha" *transloco="let t">
      <h2>{{ t('andamento.titulo') }}</h2>
      @if (dados(); as a) {
        <cca-barra-paginas [andamento]="a" />
        @if (!a.total && podeCadastrar) {
          <div>
            <a mat-stroked-button [routerLink]="['/materiais', a.livroId]">{{
              t('andamento.cadastrar_total')
            }}</a>
          </div>
        }
        <dl class="dados">
          <div>
            <dt>{{ t('andamento.feitas') }}</dt>
            <dd>{{ a.trechos.length ? intervalos(a.trechos) : '–' }}</dd>
          </div>
          @if (a.puladas.length) {
            <div>
              <dt>{{ t('andamento.puladas') }}</dt>
              <dd>{{ intervalos(a.puladas) }}</dd>
            </div>
          }
          <div>
            <dt>{{ t('andamento.media') }}</dt>
            <dd>{{ a.media === null ? '–' : decimal(a.media) }}</dd>
          </div>
          <div>
            <dt>{{ t('andamento.meta') }}</dt>
            <dd>{{ a.meta ?? t('andamento.sem_meta') }}</dd>
          </div>
          @if (a.previsao; as p) {
            <div>
              <dt>{{ t('andamento.previsao') }}</dt>
              <dd>
                {{ p.data ? (p.data | dataLocal) : t('andamento.previsao_sem_data') }}
                <span class="suave">({{ t('andamento.previsao_aulas', { n: p.aulas }) }})</span>
              </dd>
            </div>
          }
        </dl>
        @if (a.podeMudarMeta) {
          <form class="meta" [formGroup]="form" (ngSubmit)="salvar()" novalidate>
            <cca-campo rotulo="andamento.meta_campo" tipo="number" [controle]="meta" />
            <button mat-flat-button [disabled]="ocupado()">{{ t('andamento.salvar_meta') }}</button>
          </form>
        }
        @if (a.aulas.length) {
          <details>
            <summary>{{ t('andamento.por_aula') }}</summary>
            <ul class="itens">
              @for (x of a.aulas; track x.data) {
                <li>
                  <span>
                    <strong>{{ t('andamento.paginas', { n: intervalo(x) }) }}</strong>
                    <span class="suave">{{ t('andamento.quantidade', { n: x.quantidade }) }}</span>
                  </span>
                  <a class="ir" [routerLink]="['/frequencia', a.turmaId, x.data]">{{
                    x.data | dataLocal
                  }}</a>
                </li>
              }
            </ul>
          </details>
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
    .meta {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 12px;
      align-items: flex-start;
    }
    .meta cca-campo {
      flex: 0 1 280px;
      width: auto;
    }
    .meta button {
      margin-top: 6px;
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
export class AndamentoTurma {
  private readonly servico = inject(AndamentoService);
  private readonly avisos = inject(AvisosService);
  private readonly preferencias = inject(PreferenciasService).atual;
  protected readonly podeCadastrar = inject(SessaoService).pode('materiais:editar');
  readonly turmaId = input.required<number>();
  /** O histórico da turma ganhou uma linha. */
  readonly metaMudou = output();

  protected readonly intervalo = intervalo;
  protected readonly intervalos = intervalos;
  protected readonly ocupado = signal(false);
  protected readonly meta = new FormControl<number | null>(null, (c) => {
    const n = numero(c.value);
    return n === null || (Number.isInteger(n) && n >= 1 && n <= MAX_META) ? null : { meta: true };
  });
  /** Sem um grupo, o Angular não trata o envio e o navegador recarrega a página. */
  protected readonly form = new FormGroup({ meta: this.meta });
  protected readonly pagina = resource({
    params: () => this.turmaId(),
    loader: ({ params }) => this.servico.obter(params),
  });
  protected readonly dados = computed(() =>
    this.pagina.hasValue() ? this.pagina.value() : undefined,
  );

  constructor() {
    effect(() => {
      const a = this.dados();
      if (a) this.meta.reset(a.meta);
    });
  }

  protected decimal(n: number): string {
    return n.toLocaleString(this.preferencias().idioma, { maximumFractionDigits: 1 });
  }

  protected async salvar(): Promise<void> {
    this.meta.markAsTouched();
    if (this.ocupado() || this.meta.invalid) return;
    this.ocupado.set(true);
    try {
      this.pagina.set(await this.servico.gravarMeta(this.turmaId(), numero(this.meta.value)));
      this.avisos.sucesso('andamento.meta_salva');
      this.metaMudou.emit();
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupado.set(false);
    }
  }
}
