import { telefones } from '../../shared/buscar';
import { Avatar } from '../../shared/avatar';
import { Component, computed, inject, input, linkedSignal, resource, signal } from '@angular/core';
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
import { mascarar } from '../../shared/formatos';
import { Cartao, Celula, Coluna, Tabela } from '../../shared/tabela';
import { LivrosService } from '../materiais/livros.service';
import { ultimoDoCurso } from '../materiais/modelos';
import { AlunosService } from './alunos.service';
import { CartaoAluno } from './cartao-aluno';
import { Aluno, Percurso, SituacaoAluno, telefoneDeContato, TOM_SITUACAO } from './modelos';

@Component({
  imports: [
    AlternarVisao,
    Avatar,
    CabecalhoPagina,
    Cartao,
    CartaoAluno,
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
      <cca-cabecalho-pagina [titulo]="t('modulos.alunos')" [descricao]="t('alunos.descricao')">
        <a mat-stroked-button routerLink="em-risco">{{ t('riscos.titulo') }}</a>
        @if (sessao.pode('alunos:editar')) {
          <a mat-stroked-button routerLink="importacao">{{ t('importacao.titulo') }}</a>
        }
        @if (!restrito) {
          <a mat-stroked-button routerLink="responsaveis">{{ t('responsaveis.titulo') }}</a>
        }
        @if (sessao.pode('alunos:editar')) {
          <a mat-flat-button routerLink="novo">{{ t('alunos.novo') }}</a>
        }
      </cca-cabecalho-pagina>
      @if (dados.isLoading()) {
        <cca-estado tipo="carregando" />
      } @else if (dados.error()) {
        <cca-estado tipo="erro"
          ><button mat-stroked-button (click)="dados.reload()">
            {{ t('acoes.tentar_de_novo') }}
          </button></cca-estado
        >
      } @else if (restrito && !dados.value()?.alunos?.length) {
        <cca-estado tipo="vazio" [mensagem]="t('alunos.sem_turmas')" />
      } @else {
        <cca-tabela
          [colunas]="colunas"
          [linhas]="filtrados()"
          [emCartoes]="vista() === 'cartoes'"
          [titulo]="t('modulos.alunos')"
          [termos]="termos"
        >
          <mat-form-field appearance="outline" subscriptSizing="dynamic" class="filtro">
            <mat-label>{{ t('alunos.situacao') }}</mat-label>
            <select matNativeControl #s (change)="situacao.set(s.value)">
              <option value="">{{ t('alunos.todas') }}</option>
              @for (x of situacoes; track x) {
                <option [value]="x" [selected]="x === situacao()">{{ t('alunos.' + x) }}</option>
              }
            </select>
          </mat-form-field>
          <mat-form-field appearance="outline" subscriptSizing="dynamic" class="filtro">
            <mat-label>{{ t('alunos.idioma_estudado') }}</mat-label>
            <select matNativeControl #i (change)="idioma.set(i.value)">
              <option value="">{{ t('alunos.todos') }}</option>
              @for (x of idiomas(); track x) {
                <option [value]="x" [selected]="x === idioma()">{{ x }}</option>
              }
            </select>
          </mat-form-field>
          <mat-form-field appearance="outline" subscriptSizing="dynamic" class="filtro">
            <mat-label>{{ t('formatura.titulo') }}</mat-label>
            <select matNativeControl #f (change)="formatura.set(f.value)">
              <option value="">{{ t('alunos.todos') }}</option>
              <option value="FORMANDO">{{ t('formatura.formandos') }}</option>
              <option value="FORMADO">{{ t('formatura.formados') }}</option>
            </select>
          </mat-form-field>
          <cca-alternar-visao class="visao" [visao]="vista()" />
          <ng-template ccaCartao let-a>
            <cca-cartao-aluno [aluno]="a" [livros]="dados.value()!.livros" />
          </ng-template>
          <ng-template ccaCelula="nome" let-a
            ><span class="pessoa"
              ><cca-avatar [nome]="a.nome" dono="alunos" [id]="a.id" [foto]="a.foto" /><strong>{{
                a.nome
              }}</strong></span
            ></ng-template
          >
          <ng-template ccaCelula="situacao" let-a>
            <cca-etiqueta [tom]="tom[$any(a.situacao)]">{{
              t('alunos.' + a.situacao)
            }}</cca-etiqueta>
          </ng-template>
          <ng-template ccaCelula="acao" let-a>
            <a
              mat-stroked-button
              [routerLink]="[a.id]"
              [attr.aria-label]="t('alunos.ficha') + ': ' + a.nome"
              >{{ t('alunos.ficha') }}</a
            >
          </ng-template>
        </cca-tabela>
      }
    </ng-container>
  `,
  styles: `
    .filtro {
      flex: 1 1 150px;
      max-width: 220px;
    }
    .visao {
      margin-left: auto;
    }
    @media (max-width: 767px) {
      .filtro {
        max-width: none;
      }
    }
  `,
})
export class Alunos {
  private readonly servico = inject(AlunosService);
  private readonly livros = inject(LivrosService);
  private readonly t = inject(TranslocoService);
  protected readonly sessao = inject(SessaoService);
  /** O professor só recebe da API os alunos das próprias turmas. */
  protected readonly restrito = !this.sessao.alcancaTodos('alunos:ver');
  protected readonly tom: Record<string, 'sucesso' | 'neutro' | 'aviso'> = TOM_SITUACAO;
  protected readonly situacoes: SituacaoAluno[] = ['ATIVO', 'INATIVO', 'DESISTENTE'];
  /** Vêm do endereço, quando se chega por um número ou gráfico do dashboard. */
  readonly situacaoInicial = input<string>(undefined, { alias: 'situacao' });
  readonly idiomaInicial = input<string>(undefined, { alias: 'idioma' });
  readonly visao = input<string>();
  protected readonly vista = computed(() => lerVisao(this.visao()));
  protected readonly situacao = linkedSignal(() => this.situacaoInicial() ?? '');
  protected readonly formatura = signal('');
  protected readonly idioma = linkedSignal(() => this.idiomaInicial() ?? '');

  protected readonly dados = resource({
    loader: async () => {
      const [alunos, livros] = await Promise.all([this.servico.listar(), this.livros.listar()]);
      return {
        alunos,
        livros: new Map(livros.map((l) => [l.id, l.nome])),
        ultimos: new Set(livros.filter(ultimoDoCurso).map((l) => l.id)),
      };
    },
  });
  private readonly alunos = computed(() =>
    this.dados.hasValue() ? this.dados.value().alunos : [],
  );
  protected readonly idiomas = computed(() => [
    ...new Set(this.alunos().flatMap((a) => a.percursos.map((p) => p.idioma))),
  ]);
  protected readonly filtrados = computed(() =>
    this.alunos().filter(
      (a) =>
        (!this.situacao() || a.situacao === this.situacao()) &&
        ((!this.idioma() && !this.formatura()) || a.percursos.some((p) => this.noFiltro(a, p))),
    ),
  );
  /** Os dois filtros olham o mesmo idioma: formando em espanhol não é o formando em inglês. */
  private noFiltro(a: Aluno, p: Percurso): boolean {
    if (this.idioma() && p.idioma !== this.idioma()) return false;
    if (this.formatura() === 'FORMADO') return p.situacao === 'CONCLUIDO';
    return (
      !this.formatura() ||
      (a.situacao === 'ATIVO' &&
        p.situacao === 'EM_CURSO' &&
        !!this.dados.value()?.ultimos.has(p.livroId))
    );
  }
  /** Buscados mesmo sem aparecer na tabela. CPF e telefone valem com ou sem pontuação. */
  protected readonly termos = (a: Aluno) => [
    a.cpf,
    mascarar('cpf', a.cpf),
    a.email,
    ...[a, ...a.responsaveis].flatMap((x) =>
      telefones(x.telefone, mascarar('telefone', x.telefone)),
    ),
    ...a.responsaveis.map((r) => r.nome),
    ...a.percursos.map((p) => p.idioma),
    ...a.turmas.filter((x) => !x.fim).map((x) => x.nome),
  ];
  protected readonly colunas: Coluna<Aluno>[] = [
    { id: 'codigo', rotulo: 'pessoas.codigo', valor: (a) => a.codigo },
    { id: 'nome', rotulo: 'pessoas.nome', valor: (a) => a.nome },
    {
      id: 'livros',
      rotulo: 'alunos.livros',
      valor: (a) =>
        a.percursos
          .map((p) => this.dados.value()?.livros.get(p.livroId))
          .filter(Boolean)
          .join(', ') || '–',
    },
    {
      id: 'turma',
      rotulo: 'modulos.turmas',
      secundaria: true,
      valor: (a) =>
        a.turmas
          .filter((x) => !x.fim)
          .map((x) => x.nome)
          .join(', ') || '–',
    },
    {
      id: 'contato',
      rotulo: 'pessoas.telefone',
      secundaria: true,
      valor: (a) => telefoneDeContato(a) || '–',
    },
    {
      id: 'situacao',
      rotulo: 'alunos.situacao',
      valor: (a) => this.t.translate('alunos.' + a.situacao),
    },
    { id: 'acao', rotulo: 'livros.acoes' },
  ];
}
