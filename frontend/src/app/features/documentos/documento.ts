import { Component, inject, input, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Estado } from '../../shared/estado';
import { DocumentosService } from './documentos.service';
import { FolhaDocumento } from './folha';

/** Um documento emitido, para imprimir, salvar em PDF ou tirar segunda via. */
@Component({
  imports: [
    CabecalhoPagina,
    Estado,
    FolhaDocumento,
    MatButtonModule,
    RouterLink,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      @if (pagina.isLoading()) {
        <cca-estado tipo="carregando" />
      } @else if (pagina.error()) {
        <cca-estado tipo="erro"
          ><button mat-stroked-button type="button" (click)="pagina.reload()">
            {{ t('acoes.tentar_de_novo') }}
          </button></cca-estado
        >
      } @else if (pagina.value()) {
        @let d = pagina.value()!;
        <!-- O título da página vira o nome do arquivo PDF. -->
        <cca-cabecalho-pagina
          class="nao-imprime"
          [titulo]="t('documentos.' + d.conteudo.tipo) + ' – ' + d.aluno.nome"
          [descricao]="'Nº ' + d.numero + ' · ' + t('documentos.emitido_por', { nome: d.por })"
        >
          <a mat-stroked-button routerLink="/documentos">{{ t('documentos.ver_todos') }}</a>
          @if (d.valido) {
            <button mat-flat-button type="button" (click)="imprimir()">
              {{ t('boletim.imprimir') }}
            </button>
          }
        </cca-cabecalho-pagina>
        @if (!d.valido) {
          <p class="cartao erro nao-imprime" role="status">{{ t('documentos.invalido') }}</p>
        }
        <cca-folha-documento [documento]="d" />
      }
    </ng-container>
  `,
})
export class PaginaDocumento {
  private readonly servico = inject(DocumentosService);
  readonly id = input.required<string>();
  protected readonly pagina = resource({
    params: () => Number(this.id()),
    loader: ({ params }) => this.servico.obter(params),
  });
  protected imprimir(): void {
    window.print();
  }
}
