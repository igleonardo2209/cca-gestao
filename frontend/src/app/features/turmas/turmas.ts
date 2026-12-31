import { buscar } from '../../shared/buscar';
import { Component, computed, inject, input, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { SessaoService } from '../../core/sessao.service';
import { AlternarVisao, lerVisao } from '../../shared/alternar-visao';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { textoHorarios } from '../../shared/horarios';
import { Celula, Coluna, Tabela } from '../../shared/tabela';
import { AndamentoService } from '../andamento/andamento.service';
import { CartaoTurma } from './cartao-turma';
import { MedidaCartao } from './medida-cartao';
import { TurmaResumo } from './modelos';
import { TurmasService } from './turmas.service';

@Component({
  imports: [
    AlternarVisao,
    CabecalhoPagina,
    CartaoTurma,
    Celula,
    Estado,
    Etiqueta,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MedidaCartao,
    RouterLink,
    Tabela,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      <cca-cabecalho-pagina [titulo]="t('modulos.turmas')" [descricao]="t('turmas.descricao')">
        @if (podeEditar) {
          <a mat-flat-button routerLink="nova">{{ t('turmas.nova') }}</a>
        }
      </cca-cabecalho-pagina>
      @if (lista.isLoading()) {
        <cca-estado tipo="carregando" />
      } @else if (lista.error()) {
        <cca-estado tipo="erro"
          ><button mat-stroked-button (click)="lista.reload()">
            {{ t('acoes.tentar_de_novo') }}
          </button></cca-estado
        >
      } @else {
        <div class="filtros">
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>{{ t('tabela.buscar') }}</mat-label>
            <input matInput type="search" #b [value]="busca()" (input)="busca.set(b.value)" />
          </mat-form-field>
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>{{ t('alunos.situacao') }}</mat-label>
            <select matNativeControl #s [value]="situacao()" (change)="situacao.set(s.value)">
              <option value="ATIVA">{{ t('turmas.ativas') }}</option>
              <option value="ENCERRADA">{{ t('turmas.encerradas') }}</option>
              <option value="">{{ t('alunos.todas') }}</option>
            </select>
          </mat-form-field>
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>{{ t('livros.idioma') }}</mat-label>
            <select matNativeControl #i (change)="idioma.set(i.value)">
              <option value="">{{ t('alunos.todos') }}</option>
              @for (x of idiomas(); track x) {
                <option [value]="x">{{ x }}</option>
              }
            </select>
          </mat-form-field>
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>{{ t('formatura.titulo') }}</mat-label>
            <select matNativeControl #f [value]="formatura()" (change)="filtrarFormatura(f.value)">
              <option value="">{{ t('alunos.todas') }}</option>
              <option value="FORMANDA">{{ t('formatura.formandas') }}</option>
              <option value="FORMADA">{{ t('formatura.formadas') }}</option>
            </select>
          </mat-form-field>
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>{{ t('turmas.vagas') }}</mat-label>
            <select matNativeControl #v (change)="lotacao.set(v.value)">
              <option value="">{{ t('alunos.todas') }}</option>
              @for (x of lotacoes; track x) {
                <option [value]="x">{{ t('turmas.' + x) }}</option>
              }
            </select>
          </mat-form-field>
        </div>
        <div class="barra-lista">
          <p class="suave" role="status">
            {{ t('tabela.resultados', { total: filtradas().length }) }}
          </p>
          <cca-alternar-visao [visao]="vista()" />
        </div>
        @if (!filtradas().length) {
          <cca-estado
            tipo="vazio"
            [mensagem]="busca() ? t('tabela.nada', { termo: busca() }) : t('turmas.nenhuma')"
          />
        } @else if (vista() === 'cartoes') {
          <ul class="cartoes">
            @for (x of filtradas(); track x.id) {
              <li>
                <cca-cartao-turma [turma]="x" [destino]="[x.id]" [ocupacao]="x">
                  @if (andamentos().get(x.id); as a) {
                    <cca-medida-cartao
                      [rotulo]="t('turmas.progresso')"
                      [valor]="a.total ? inteiro(a.percentual!) + '%' : null"
                      [barra]="a.total ? a.percentual : null"
                    >
                      @if (a.total) {
                        {{ t('turmas.livro_ate', { n: a.feitas, total: a.total }) }}
                      } @else {
                        @if (a.feitas) {
                          {{ t('turmas.livro_feitas', { n: a.feitas }) }} ·
                        }
                        {{ t('turmas.livro_sem_total') }}
                      }
                    </cca-medida-cartao>
                  }
                </cca-cartao-turma>
              </li>
            }
          </ul>
        } @else {
          <cca-tabela
            [colunas]="colunas"
            [linhas]="filtradas()"
            [titulo]="t('modulos.turmas')"
            [buscavel]="false"
          >
            <ng-template ccaCelula="nome" let-x
              ><span
                ><strong>
                  @if (x.emoji) {
                    <span aria-hidden="true">{{ x.emoji }} </span>
                  }
                  {{ x.nome }}</strong
                >
                <small class="suave">{{ x.codigo }}</small></span
              ></ng-template
            >
            <ng-template ccaCelula="professor" let-x
              ><span
                >{{ x.professor }}
                @if (x.substituto) {
                  <small class="suave">{{
                    t('turmas.hoje_com', { nome: x.substituto.nome })
                  }}</small>
                }
              </span></ng-template
            >
            <ng-template ccaCelula="ocupacao" let-x>
              <span class="ocupacao"
                ><span class="numero">{{
                  t('turmas.ocupacao_de', { n: x.alunoIds.length, total: x.capacidade })
                }}</span>
                @if (x.situacao === 'ENCERRADA') {
                  <cca-etiqueta>{{ t('turmas.encerrada') }}</cca-etiqueta>
                } @else if (x.lotacao !== 'LIVRE') {
                  <cca-etiqueta [tom]="x.lotacao === 'LOTADA' ? 'erro' : 'aviso'">{{
                    t('turmas.' + x.lotacao)
                  }}</cca-etiqueta>
                }
              </span>
            </ng-template>
            <ng-template ccaCelula="acao" let-x>
              <a
                mat-stroked-button
                [routerLink]="[x.id]"
                [attr.aria-label]="t('turmas.abrir') + ': ' + x.nome"
                >{{ t('turmas.abrir') }}</a
              >
            </ng-template>
          </cca-tabela>
        }
      }
    </ng-container>
  `,
  styles: `
    @media (max-width: 1199px) {
      .filtros {
        grid-template-columns: 1fr 1fr;
      }
      .filtros > :first-child {
        grid-column: 1 / -1;
      }
    }
    @media (min-width: 1200px) {
      .filtros {
        grid-template-columns: 1.4fr repeat(4, 1fr);
      }
    }
    small {
      display: block;
    }
    .ocupacao {
      display: inline-flex;
      flex-wrap: wrap;
      gap: 4px 8px;
      align-items: center;
    }
  `,
})
export class Turmas {
  private readonly servico = inject(TurmasService);
  private readonly andamentoServico = inject(AndamentoService);
  private readonly t = inject(TranslocoService);
  /** Vem do endereço, para continuar igual ao voltar de uma turma. */
  readonly visao = input<string>();
  protected readonly vista = computed(() => lerVisao(this.visao()));
  protected readonly podeEditar = inject(SessaoService).pode('turmas:editar');
  protected readonly lotacoes = ['LIVRE', 'QUASE', 'LOTADA'] as const;
  protected readonly busca = signal('');
  protected readonly situacao = signal('ATIVA');
  protected readonly idioma = signal('');
  protected readonly lotacao = signal('');
  protected readonly formatura = signal('');
  protected readonly lista = resource({ loader: () => this.servico.listar() });
  private readonly andamento = resource({ loader: () => this.andamentoServico.listar() });
  /** Sem ele, os cartões aparecem do mesmo jeito, só sem o progresso. */
  protected readonly andamentos = computed(
    () =>
      new Map((this.andamento.hasValue() ? this.andamento.value() : []).map((a) => [a.turmaId, a])),
  );
  /** Só mostra 100% quando acabou mesmo. */
  protected readonly inteiro = Math.floor;
  private readonly turmas = computed(() => (this.lista.hasValue() ? this.lista.value() : []));
  protected readonly idiomas = computed(() => [...new Set(this.turmas().map((x) => x.idioma))]);
  protected readonly filtradas = computed(() => {
    const lista = this.turmas().filter(
      (x) =>
        (!this.situacao() || x.situacao === this.situacao()) &&
        (!this.idioma() || x.idioma === this.idioma()) &&
        (!this.formatura() || x.formatura === this.formatura()) &&
        (!this.lotacao() || x.lotacao === this.lotacao()),
    );
    return buscar(
      lista,
      this.busca(),
      (x) => x.nome,
      (x) => this.termos(x),
    );
  });
  /** A turma formada já encerrou, e a lista abre só com as ativas: a situação acompanha. */
  protected filtrarFormatura(f: string): void {
    this.formatura.set(f);
    this.situacao.set(f === 'FORMADA' ? 'ENCERRADA' : 'ATIVA');
  }
  private termos(x: TurmaResumo): string[] {
    return [
      x.codigo,
      x.idioma,
      x.livro,
      x.nivel ?? '',
      x.professor,
      x.substituto?.nome ?? '',
      ...textoHorarios(x.horarios, this.t).split(', '),
    ];
  }
  protected readonly colunas: Coluna<TurmaResumo>[] = [
    { id: 'nome', rotulo: 'turmas.turma', valor: (x) => x.nome },
    { id: 'livro', rotulo: 'livros.nome', valor: (x) => x.livro, secundaria: true },
    { id: 'professor', rotulo: 'turmas.professor', valor: (x) => x.professor },
    {
      id: 'horario',
      rotulo: 'turmas.horario',
      valor: (x) => textoHorarios(x.horarios, this.t),
    },
    { id: 'ocupacao', rotulo: 'modulos.alunos', valor: (x) => x.alunoIds.length },
    { id: 'acao', rotulo: 'livros.acoes' },
  ];
}
