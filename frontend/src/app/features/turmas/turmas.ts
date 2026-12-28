import { Component, computed, inject, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { SessaoService } from '../../core/sessao.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { textoHorarios } from '../../shared/horarios';
import { Celula, Coluna, Tabela } from '../../shared/tabela';
import { TurmaResumo } from './modelos';
import { TurmasService } from './turmas.service';

@Component({
  imports: [
    CabecalhoPagina,
    Celula,
    Estado,
    Etiqueta,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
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
            <mat-label>{{ t('turmas.vagas') }}</mat-label>
            <select matNativeControl #v (change)="lotacao.set(v.value)">
              <option value="">{{ t('alunos.todas') }}</option>
              @for (x of lotacoes; track x) {
                <option [value]="x">{{ t('turmas.' + x) }}</option>
              }
            </select>
          </mat-form-field>
        </div>
        <cca-tabela
          [colunas]="colunas"
          [linhas]="filtradas()"
          [titulo]="t('modulos.turmas')"
          [termos]="termos"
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
                <small class="suave">{{ t('turmas.hoje_com', { nome: x.substituto.nome }) }}</small>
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
    </ng-container>
  `,
  styles: `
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
  private readonly t = inject(TranslocoService);
  protected readonly podeEditar = inject(SessaoService).pode('turmas:editar');
  protected readonly lotacoes = ['LIVRE', 'QUASE', 'LOTADA'] as const;
  protected readonly situacao = signal('ATIVA');
  protected readonly idioma = signal('');
  protected readonly lotacao = signal('');
  protected readonly lista = resource({ loader: () => this.servico.listar() });
  private readonly turmas = computed(() => (this.lista.hasValue() ? this.lista.value() : []));
  protected readonly idiomas = computed(() => [...new Set(this.turmas().map((x) => x.idioma))]);
  protected readonly filtradas = computed(() =>
    this.turmas().filter(
      (x) =>
        (!this.situacao() || x.situacao === this.situacao()) &&
        (!this.idioma() || x.idioma === this.idioma()) &&
        (!this.lotacao() || x.lotacao === this.lotacao()),
    ),
  );
  protected readonly termos = (x: TurmaResumo) =>
    `${x.codigo} ${x.idioma} ${x.nivel ?? ''} ${x.substituto?.nome ?? ''}`;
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
