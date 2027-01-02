import { Component, computed, inject, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { SessaoService } from '../../core/sessao.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { Celula, Coluna, Tabela } from '../../shared/tabela';
import { LivrosService } from './livros.service';
import { lacunas, Livro, sequencias } from './modelos';

const situacao = (l: Livro) => (l.ativo ? (l.rascunho ? 'com_alteracao' : 'em_uso') : 'a_definir');
const avaliacao = (l: Livro) => l.ativo ?? l.rascunho;

@Component({
  imports: [
    CabecalhoPagina,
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
      <cca-cabecalho-pagina [titulo]="t('modulos.materiais')" [descricao]="t('livros.descricao')">
        @if (podeSolicitar) {
          <a mat-stroked-button routerLink="solicitacao-de-livro">{{
            t('proximo_livro.titulo')
          }}</a>
        }
        @if (podeEditar) {
          <a mat-flat-button routerLink="novo">{{ t('livros.novo') }}</a>
        }
      </cca-cabecalho-pagina>
      @if (livros.isLoading()) {
        <cca-estado tipo="carregando" />
      } @else if (livros.error()) {
        <cca-estado tipo="erro"
          ><button mat-stroked-button (click)="livros.reload()">
            {{ t('acoes.tentar_de_novo') }}
          </button></cca-estado
        >
      } @else {
        @for (s of ordem(); track s[0].id) {
          <section class="cartao">
            <h2>{{ t('livros.sequencia', { idioma: s[0].idioma }) }}</h2>
            <ol>
              @for (l of s; track l.id) {
                <li>{{ l.nome }}</li>
              }
            </ol>
          </section>
        }
        <cca-tabela
          [colunas]="colunas"
          [linhas]="livros.value() ?? []"
          [titulo]="t('modulos.materiais')"
        >
          <ng-template ccaCelula="nome" let-l>
            <span
              ><strong>{{ l.nome }}</strong>
              @if (l.publico === 'INFANTIL') {
                <small class="suave">{{ t('livros.INFANTIL') }}</small>
              }
              @if (!l.disponivel) {
                <small class="suave">{{ t('livros.indisponivel') }}</small>
              }
            </span>
          </ng-template>
          <ng-template ccaCelula="situacao" let-l>
            <cca-etiqueta [tom]="l.ativo ? 'sucesso' : 'aviso'">{{
              t('livros.' + situacao(l))
            }}</cca-etiqueta>
          </ng-template>
          <ng-template ccaCelula="acao" let-l>
            <a
              mat-stroked-button
              [routerLink]="[l.id]"
              [attr.aria-label]="t(rotuloAcao) + ': ' + l.nome"
              >{{ t(rotuloAcao) }}</a
            >
          </ng-template>
        </cca-tabela>
      }
    </ng-container>
  `,
  styles: `
    ol {
      display: flex;
      flex-wrap: wrap;
      gap: 8px 0;
      margin: 12px 0 0;
      padding: 0;
      list-style: none;
    }
    li {
      display: flex;
      align-items: center;
      font-weight: 600;
    }
    li:not(:last-child)::after {
      content: '→' / '';
      margin: 0 12px;
      color: var(--suave);
      font-weight: 400;
    }
    small {
      display: block;
    }
  `,
})
export class Livros {
  private readonly servico = inject(LivrosService);
  private readonly t = inject(TranslocoService);
  protected readonly podeEditar = inject(SessaoService).pode('materiais:editar');
  protected readonly podeSolicitar = inject(SessaoService).pode('matriculas:editar');
  protected readonly rotuloAcao = this.podeEditar ? 'livros.editar' : 'livros.ver';
  protected readonly situacao = situacao;
  protected readonly livros = resource({ loader: () => this.servico.listar() });
  protected readonly ordem = computed(() =>
    sequencias(this.livros.hasValue() ? this.livros.value() : []),
  );
  protected readonly colunas: Coluna<Livro>[] = [
    { id: 'nome', rotulo: 'livros.nome', valor: (l) => l.nome },
    { id: 'idioma', rotulo: 'livros.idioma', valor: (l) => l.idioma, secundaria: true },
    { id: 'nivel', rotulo: 'livros.nivel', valor: (l) => l.nivel ?? '–' },
    {
      id: 'unidades',
      rotulo: 'livros.unidades',
      valor: (l) => avaliacao(l)?.unidades ?? '–',
      numerica: true,
    },
    {
      id: 'provas',
      rotulo: 'livros.provas',
      numerica: true,
      valor: (l) => lacunas(avaliacao(l)?.unidades, avaliacao(l)?.unidadesPorProva).length || '–',
    },
    {
      id: 'situacao',
      rotulo: 'livros.avaliacao',
      valor: (l) => this.t.translate('livros.' + situacao(l)),
    },
    { id: 'acao', rotulo: 'livros.acoes' },
  ];
}
