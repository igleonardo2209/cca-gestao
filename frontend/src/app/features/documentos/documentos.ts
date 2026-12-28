import { Component, inject, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { DataLocalPipe } from '../../shared/formatos';
import { Celula, Coluna, Tabela } from '../../shared/tabela';
import { DocumentosService } from './documentos.service';
import { DocumentoResumo } from './modelos';

/** Tudo o que a escola já emitiu, do mais novo para o mais antigo. */
@Component({
  imports: [
    CabecalhoPagina,
    Celula,
    DataLocalPipe,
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
        [titulo]="t('modulos.documentos')"
        [descricao]="t('documentos.descricao')"
      >
        <a mat-flat-button routerLink="novo">{{ t('documentos.emitir') }}</a>
      </cca-cabecalho-pagina>
      @if (lista.isLoading()) {
        <cca-estado tipo="carregando" />
      } @else if (lista.error()) {
        <cca-estado tipo="erro"
          ><button mat-stroked-button type="button" (click)="lista.reload()">
            {{ t('acoes.tentar_de_novo') }}
          </button></cca-estado
        >
      } @else if (!lista.value()?.length) {
        <section class="cartao">
          <p>{{ t('documentos.nenhum') }}</p>
        </section>
      } @else {
        <cca-tabela
          [colunas]="colunas"
          [linhas]="lista.value()!"
          [titulo]="t('modulos.documentos')"
        >
          <ng-template ccaCelula="tipo" let-x>
            <span class="situacao">
              <strong>{{ t('documentos.' + x.tipo) }}</strong>
              @if (!x.valido) {
                <cca-etiqueta tom="erro">{{ t('documentos.sem_validade') }}</cca-etiqueta>
              }
            </span>
          </ng-template>
          <ng-template ccaCelula="data" let-x>{{ x.data | dataLocal }}</ng-template>
          <ng-template ccaCelula="acao" let-x>
            <a
              mat-stroked-button
              [routerLink]="[x.id]"
              [attr.aria-label]="t('documentos.abrir') + ': ' + x.numero"
              >{{ t('documentos.abrir') }}</a
            >
          </ng-template>
        </cca-tabela>
      }
    </ng-container>
  `,
})
export class Documentos {
  private readonly servico = inject(DocumentosService);
  private readonly t = inject(TranslocoService);
  protected readonly lista = resource({ loader: () => this.servico.listar() });
  protected readonly colunas: Coluna<DocumentoResumo>[] = [
    { id: 'numero', rotulo: 'documentos.numero', valor: (x) => x.numero },
    {
      id: 'tipo',
      rotulo: 'documentos.documento',
      valor: (x) => this.t.translate(`documentos.${x.tipo}`),
    },
    { id: 'aluno', rotulo: 'horarios.aluno', valor: (x) => `${x.aluno} (${x.codigo})` },
    { id: 'livro', rotulo: 'documentos.livro', valor: (x) => x.livro ?? '', secundaria: true },
    { id: 'data', rotulo: 'documentos.data', valor: (x) => x.data },
    { id: 'por', rotulo: 'documentos.por', valor: (x) => x.por, secundaria: true },
    { id: 'acao', rotulo: 'livros.acoes' },
  ];
}
