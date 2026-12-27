import { Component, inject, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { SessaoService } from '../../core/sessao.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { Celula, Coluna, Tabela } from '../../shared/tabela';
import { MateriaisService } from './materiais.service';
import { Material } from './modelos';

const situacao = (m: Material) =>
  m.ativo ? (m.rascunho ? 'com_alteracao' : 'em_uso') : m.rascunho ? 'incompleto' : 'sem_criterios';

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
      <cca-cabecalho-pagina
        [titulo]="t('modulos.materiais')"
        [descricao]="t('materiais.descricao')"
      />
      @if (materiais.isLoading()) {
        <cca-estado tipo="carregando" />
      } @else if (materiais.error()) {
        <cca-estado tipo="erro"
          ><button mat-stroked-button (click)="materiais.reload()">
            {{ t('acoes.tentar_de_novo') }}
          </button></cca-estado
        >
      } @else {
        <cca-tabela
          [colunas]="colunas"
          [linhas]="materiais.value() ?? []"
          [titulo]="t('modulos.materiais')"
        >
          <ng-template ccaCelula="nome" let-m
            ><strong>{{ m.nome }}</strong></ng-template
          >
          <ng-template ccaCelula="situacao" let-m>
            <cca-etiqueta [tom]="m.ativo ? 'sucesso' : 'aviso'">{{
              t('materiais.' + situacao(m))
            }}</cca-etiqueta>
          </ng-template>
          <ng-template ccaCelula="acao" let-m>
            <a
              mat-stroked-button
              [routerLink]="[m.id, 'criterios']"
              [attr.aria-label]="t(rotuloAcao) + ': ' + m.nome"
              >{{ t(rotuloAcao) }}</a
            >
          </ng-template>
        </cca-tabela>
        <p class="suave">{{ t('materiais.proxima_fase') }}</p>
      }
    </ng-container>
  `,
})
export class Materiais {
  private readonly servico = inject(MateriaisService);
  private readonly t = inject(TranslocoService);
  protected readonly sessao = inject(SessaoService);
  protected readonly rotuloAcao = this.sessao.pode('criterios:editar')
    ? 'materiais.editar'
    : 'materiais.ver';
  protected readonly situacao = situacao;
  protected readonly materiais = resource({ loader: () => this.servico.listar() });
  protected readonly colunas: Coluna<Material>[] = [
    { id: 'nome', rotulo: 'materiais.nome', valor: (m) => m.nome },
    { id: 'idioma', rotulo: 'materiais.idioma', valor: (m) => m.idioma },
    {
      id: 'quantidade',
      rotulo: 'materiais.criterios',
      valor: (m) => (m.rascunho ?? m.ativo)?.criterios.length ?? 0,
      numerica: true,
      secundaria: true,
    },
    {
      id: 'situacao',
      rotulo: 'materiais.situacao',
      valor: (m) => this.t.translate('materiais.' + situacao(m)),
    },
    { id: 'acao', rotulo: 'materiais.acoes' },
  ];
}
