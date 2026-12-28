import { Component, computed, inject, input, linkedSignal, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { PreferenciasService } from '../../core/preferencias.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { Celula, Coluna, Tabela } from '../../shared/tabela';
import { PercentualPipe } from '../frequencia/percentual';
import { AlunoEmRisco, MOTIVOS, TOM_MOTIVO } from './modelos';
import { PainelService } from './painel.service';

/** Acompanhamento de alunos em situação de risco. O professor só recebe os das próprias turmas. */
@Component({
  imports: [
    CabecalhoPagina,
    Celula,
    Estado,
    Etiqueta,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    PercentualPipe,
    RouterLink,
    Tabela,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      <cca-cabecalho-pagina [titulo]="t('riscos.titulo')" [descricao]="t('riscos.descricao')">
        <a mat-stroked-button routerLink="/alunos">{{ t('alunos.voltar') }}</a>
      </cca-cabecalho-pagina>
      @if (dados.isLoading()) {
        <cca-estado tipo="carregando" />
      } @else if (dados.error()) {
        <cca-estado tipo="erro"
          ><button mat-stroked-button type="button" (click)="dados.reload()">
            {{ t('acoes.tentar_de_novo') }}
          </button></cca-estado
        >
      } @else {
        <div class="filtros quatro">
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>{{ t('riscos.motivo') }}</mat-label>
            <select matNativeControl #m (change)="filtroMotivo.set(m.value)">
              <option value="">{{ t('alunos.todos') }}</option>
              @for (x of motivos; track x) {
                <option [value]="x" [selected]="x === filtroMotivo()">
                  {{ t('riscos.' + x) }}
                </option>
              }
            </select>
          </mat-form-field>
          @for (f of filtros(); track f.campo) {
            <mat-form-field appearance="outline" subscriptSizing="dynamic">
              <mat-label>{{ t(f.rotulo) }}</mat-label>
              <select matNativeControl #s (change)="escolher(f.campo, s.value)">
                <option value="">{{ t('painel.todos_filtro') }}</option>
                @for (x of f.opcoes; track x) {
                  <option [value]="x">{{ x }}</option>
                }
              </select>
            </mat-form-field>
          }
        </div>
        <cca-tabela [colunas]="colunas" [linhas]="filtrados()" [titulo]="t('riscos.titulo')">
          <ng-template ccaCelula="nome" let-a
            ><strong>{{ a.nome }}</strong></ng-template
          >
          <ng-template ccaCelula="media" let-a>{{
            a.media?.toLocaleString(idiomaAtual()) ?? '–'
          }}</ng-template>
          <ng-template ccaCelula="frequencia" let-a>{{ a.frequencia | percentual }}</ng-template>
          <ng-template ccaCelula="motivos" let-a>
            <span class="situacao">
              @for (m of $any(a).motivos; track m) {
                <cca-etiqueta [tom]="tons[m]">{{ t('riscos.' + m) }}</cca-etiqueta>
              }
            </span>
          </ng-template>
          <ng-template ccaCelula="acao" let-a>
            <a
              mat-stroked-button
              [routerLink]="['/alunos', a.alunoId]"
              [attr.aria-label]="t('alunos.ficha') + ': ' + a.nome"
              >{{ t('alunos.ficha') }}</a
            >
          </ng-template>
        </cca-tabela>
        <section class="cartao">
          <h2>{{ t('riscos.regras') }}</h2>
          <dl>
            @for (m of motivos; track m) {
              <dt>{{ t('riscos.' + m) }}</dt>
              <dd class="suave">{{ t('riscos.regra_' + m) }}</dd>
            }
          </dl>
        </section>
      }
    </ng-container>
  `,
  styles: `
    .quatro {
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 150px), 1fr));
    }
    dl {
      margin: 12px 0 0;
    }
    dt {
      font-weight: 600;
    }
    dd {
      margin: 0 0 12px;
      max-width: 75ch;
    }
  `,
})
export class Riscos {
  private readonly servico = inject(PainelService);
  private readonly t = inject(TranslocoService);
  private readonly preferencias = inject(PreferenciasService).atual;
  protected readonly idiomaAtual = computed(() => this.preferencias().idioma);
  /** Vem do endereço, quando se chega por um alerta. */
  readonly motivo = input<string>();
  protected readonly filtroMotivo = linkedSignal(() => this.motivo() ?? '');
  private readonly escolhas = signal<Partial<Record<Campo, string>>>({});

  protected readonly motivos = MOTIVOS;
  protected readonly tons: Record<string, 'erro' | 'aviso'> = TOM_MOTIVO;
  protected readonly dados = resource({ loader: () => this.servico.riscos() });
  private readonly todos = computed(() => (this.dados.hasValue() ? this.dados.value() : []));
  protected readonly filtros = computed(() =>
    CAMPOS.map((f) => ({
      ...f,
      opcoes: [...new Set(this.todos().map((a) => a[f.campo]))].sort((x, y) => x.localeCompare(y)),
    })),
  );
  protected readonly filtrados = computed(() =>
    this.todos().filter(
      (a) =>
        (!this.filtroMotivo() || a.motivos.some((m) => m === this.filtroMotivo())) &&
        CAMPOS.every(({ campo }) => !this.escolhas()[campo] || a[campo] === this.escolhas()[campo]),
    ),
  );
  protected readonly colunas: Coluna<AlunoEmRisco>[] = [
    { id: 'nome', rotulo: 'pessoas.nome', valor: (a) => a.nome },
    { id: 'turma', rotulo: 'turmas.turma', valor: (a) => a.turma },
    { id: 'professor', rotulo: 'riscos.professor', valor: (a) => a.professor, secundaria: true },
    { id: 'media', rotulo: 'riscos.media', valor: (a) => a.media ?? '', numerica: true },
    {
      id: 'frequencia',
      rotulo: 'modulos.frequencia',
      valor: (a) => a.frequencia ?? '',
      numerica: true,
    },
    {
      id: 'motivos',
      rotulo: 'riscos.motivos',
      valor: (a) => a.motivos.map((m) => this.t.translate('riscos.' + m)).join(', '),
    },
    { id: 'acao', rotulo: 'livros.acoes' },
  ];

  protected escolher(campo: Campo, valor: string): void {
    this.escolhas.update((e) => ({ ...e, [campo]: valor }));
  }
}

type Campo = 'idioma' | 'turma' | 'professor';
const CAMPOS: { campo: Campo; rotulo: string }[] = [
  { campo: 'idioma', rotulo: 'livros.idioma' },
  { campo: 'turma', rotulo: 'turmas.turma' },
  { campo: 'professor', rotulo: 'riscos.professor' },
];
