import { telefones } from '../../shared/buscar';
import { Avatar } from '../../shared/avatar';
import { Component, computed, inject, input, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { SessaoService } from '../../core/sessao.service';
import { AlternarVisao, lerVisao } from '../../shared/alternar-visao';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { mascarar } from '../../shared/formatos';
import { Cartao, Celula, Coluna, Tabela } from '../../shared/tabela';
import { CartaoColaborador } from './cartao-colaborador';
import { EquipeService } from './equipe.service';
import { Colaborador, TipoEquipe } from './modelos';

/** Lista de professores ou de funcionários, conforme a rota. */
@Component({
  imports: [
    AlternarVisao,
    Avatar,
    CabecalhoPagina,
    Cartao,
    CartaoColaborador,
    Celula,
    Estado,
    Etiqueta,
    MatButtonModule,
    RouterLink,
    Tabela,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      <cca-cabecalho-pagina
        [titulo]="t('modulos.' + tipo())"
        [descricao]="t('equipe.descricao_' + tipo())"
      >
        @if (sessao.pode(tipo() + ':editar')) {
          <a mat-flat-button routerLink="novo">{{ t('equipe.novo_' + tipo()) }}</a>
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
        <cca-tabela
          [colunas]="colunas()"
          [linhas]="lista.value() ?? []"
          [titulo]="t('modulos.' + tipo())"
          [termos]="termos"
          [emCartoes]="vista() === 'cartoes'"
        >
          <cca-alternar-visao class="visao" [visao]="vista()" />
          <ng-template ccaCartao let-c><cca-cartao-colaborador [colaborador]="c" /></ng-template>
          <ng-template ccaCelula="nome" let-c
            ><span class="pessoa"
              ><cca-avatar [nome]="c.nome" dono="equipe" [id]="c.id" [foto]="c.foto" /><strong>{{
                c.nome
              }}</strong></span
            ></ng-template
          >
          <ng-template ccaCelula="situacao" let-c>
            <cca-etiqueta [tom]="c.ativo ? 'sucesso' : 'neutro'">{{
              t(c.ativo ? 'equipe.ativo' : 'equipe.inativo')
            }}</cca-etiqueta>
          </ng-template>
          <ng-template ccaCelula="acao" let-c>
            <a
              mat-stroked-button
              [routerLink]="[c.id]"
              [attr.aria-label]="t('alunos.ficha') + ': ' + c.nome"
              >{{ t('alunos.ficha') }}</a
            >
          </ng-template>
        </cca-tabela>
      }
    </ng-container>
  `,
  styles: `
    .visao {
      margin-left: auto;
    }
  `,
})
export class Equipe {
  private readonly servico = inject(EquipeService);
  private readonly t = inject(TranslocoService);
  protected readonly sessao = inject(SessaoService);
  readonly tipo = input.required<TipoEquipe>();
  readonly visao = input<string>();
  protected readonly vista = computed(() => lerVisao(this.visao()));

  protected readonly lista = resource({
    params: () => this.tipo(),
    loader: ({ params }) => this.servico.listar(params),
  });
  /** Buscados mesmo sem aparecer na tabela: o cartão mostra as turmas e o e-mail. */
  protected readonly termos = (c: Colaborador) => [
    c.cpf,
    mascarar('cpf', c.cpf),
    ...telefones(c.telefone, mascarar('telefone', c.telefone)),
    c.email,
    ...c.turmas.map((x) => x.nome),
  ];
  protected readonly colunas = computed<Coluna<Colaborador>[]>(() => [
    { id: 'codigo', rotulo: 'pessoas.codigo', valor: (c) => c.codigo },
    { id: 'nome', rotulo: 'pessoas.nome', valor: (c) => c.nome },
    ...(this.tipo() === 'professores'
      ? [
          {
            id: 'idiomas',
            rotulo: 'equipe.idiomas',
            valor: (c: Colaborador) => c.idiomas.join(', '),
          },
        ]
      : [
          {
            id: 'cargo',
            rotulo: 'equipe.cargo',
            valor: (c: Colaborador) => this.t.translate<string>('cargos.' + c.cargo),
          },
          { id: 'setor', rotulo: 'equipe.setor', valor: (c: Colaborador) => c.setor || '–' },
        ]),
    {
      id: 'telefone',
      rotulo: 'pessoas.telefone',
      valor: (c) => mascarar('telefone', c.telefone) || '–',
      secundaria: true,
    },
    {
      id: 'situacao',
      rotulo: 'alunos.situacao',
      valor: (c) => this.t.translate(c.ativo ? 'equipe.ativo' : 'equipe.inativo'),
    },
    { id: 'acao', rotulo: 'livros.acoes' },
  ]);
}
