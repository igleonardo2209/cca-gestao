import { ComponentType } from '@angular/cdk/portal';
import { Component, inject, input, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { AvisosService } from '../../core/avisos.service';
import { SessaoService } from '../../core/sessao.service';
import { Anexos } from '../../shared/anexos';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { DataLocalPipe } from '../../shared/formatos';
import { FolhaContrato } from './folha-contrato';
import { JanelaAssinatura } from './janela-assinatura';
import { JanelaCancelamento } from './janela-cancelamento';
import { MatriculasService } from './matriculas.service';
import { ContratoAberto, TOM_CONTRATO } from './modelos';

/** Um contrato emitido: imprimir, registrar a assinatura, guardar a cópia ou cancelar. */
@Component({
  imports: [
    Anexos,
    CabecalhoPagina,
    DataLocalPipe,
    Estado,
    Etiqueta,
    FolhaContrato,
    MatButtonModule,
    RouterLink,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      @if (pagina.hasValue()) {
        @let c = pagina.value();
        <!-- O título da página vira o nome do arquivo PDF. -->
        <cca-cabecalho-pagina
          class="nao-imprime"
          [titulo]="t('matriculas.contrato') + ' – ' + c.pessoa.nome"
          [descricao]="
            'Nº ' +
            c.numero +
            ' · ' +
            t('matriculas.' + c.tipo) +
            ' ' +
            c.ano +
            ' · ' +
            t('documentos.emitido_por', { nome: c.por })
          "
        >
          <a mat-stroked-button routerLink="/matriculas">{{ t('matriculas.voltar') }}</a>
          <button mat-flat-button type="button" (click)="imprimir()">
            {{ t('boletim.imprimir') }}
          </button>
        </cca-cabecalho-pagina>
        <section class="cartao pilha nao-imprime" aria-labelledby="titulo-situacao">
          <div class="topo">
            <h2 id="titulo-situacao" class="situacao">
              {{ t('alunos.situacao') }}
              <cca-etiqueta [tom]="tom[c.situacao]">{{
                t('matriculas.' + c.situacao)
              }}</cca-etiqueta>
            </h2>
            <div class="acoes">
              @if (podeEditar && c.situacao !== 'CANCELADO') {
                <button mat-stroked-button type="button" (click)="assinar(c)">
                  {{
                    t(
                      c.situacao === 'ASSINADO'
                        ? 'matriculas.mudar_assinatura'
                        : 'matriculas.registrar_assinatura'
                    )
                  }}
                </button>
                <button mat-stroked-button type="button" (click)="cancelar(c)">
                  {{ t('matriculas.cancelar') }}
                </button>
              }
              <a mat-stroked-button [routerLink]="['/alunos', c.alunoId]">{{
                t('matriculas.ver_aluno')
              }}</a>
            </div>
          </div>
          @switch (c.situacao) {
            @case ('EMITIDO') {
              <p>{{ t('matriculas.passos') }}</p>
            }
            @case ('CANCELADO') {
              <p>{{ t('matriculas.motivo') }}: {{ c.motivo || '–' }}</p>
            }
          }
          @if (c.assinadoEm) {
            <p>{{ t('matriculas.assinado_dia', { data: (c.assinadoEm | dataLocal) }) }}</p>
            @if (c.anexos.length) {
              <cca-anexos [anexos]="c.anexos" />
            } @else {
              <p class="suave">{{ t('matriculas.sem_copia') }}</p>
            }
          }
        </section>
        @if (c.texto) {
          <cca-folha-contrato [contrato]="c" />
        } @else {
          <p class="cartao">{{ t('matriculas.apagado') }}</p>
        }
      } @else if (pagina.isLoading()) {
        <cca-estado tipo="carregando" />
      } @else {
        <cca-estado tipo="erro"
          ><button mat-stroked-button type="button" (click)="pagina.reload()">
            {{ t('acoes.tentar_de_novo') }}
          </button></cca-estado
        >
      }
    </ng-container>
  `,
})
export class PaginaContrato {
  private readonly servico = inject(MatriculasService);
  private readonly avisos = inject(AvisosService);
  private readonly janela = inject(MatDialog);
  readonly id = input.required<string>();
  protected readonly podeEditar = inject(SessaoService).pode('matriculas:editar');
  protected readonly tom = TOM_CONTRATO;
  protected readonly pagina = resource({
    params: () => Number(this.id()),
    loader: ({ params }) => this.servico.obter(params),
  });

  protected imprimir(): void {
    window.print();
  }
  protected assinar = (c: ContratoAberto) =>
    this.abrir(JanelaAssinatura, c, 'matriculas.assinatura_salva');
  protected cancelar = (c: ContratoAberto) =>
    this.abrir(JanelaCancelamento, c, 'matriculas.cancelado');

  private async abrir(
    janela: ComponentType<unknown>,
    data: ContratoAberto,
    aviso: string,
  ): Promise<void> {
    const ref = this.janela.open<unknown, ContratoAberto, ContratoAberto>(janela, {
      data,
      width: '520px',
      maxWidth: '95vw',
      disableClose: true,
    });
    const novo = await firstValueFrom(ref.afterClosed());
    if (!novo) return;
    this.pagina.set(novo);
    this.avisos.sucesso(aviso);
  }
}
