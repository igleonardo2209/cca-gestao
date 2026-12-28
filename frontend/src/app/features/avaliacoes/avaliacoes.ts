import { Component, inject, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { Celula, Coluna, Tabela } from '../../shared/tabela';
import { AvaliacoesService } from './avaliacoes.service';
import { AlunoEmRecuperacao, TurmaNoPainel } from './modelos';
import { NotaPipe } from './nota';

/** Notas por turma e quem está em recuperação. */
@Component({
  imports: [
    CabecalhoPagina,
    Celula,
    Estado,
    Etiqueta,
    MatButtonModule,
    NotaPipe,
    RouterLink,
    Tabela,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      <cca-cabecalho-pagina [titulo]="t('modulos.avaliacoes')" [descricao]="t('notas.descricao')">
        <a mat-stroked-button routerLink="ano-letivo">{{ t('anos.titulo') }}</a>
      </cca-cabecalho-pagina>
      @if (pagina.hasValue()) {
        @let d = pagina.value();
        <section class="pilha">
          <h2>{{ t('modulos.turmas') }}</h2>
          <cca-tabela
            [colunas]="colunasTurma"
            [linhas]="d.turmas"
            [titulo]="t('modulos.turmas')"
            [buscavel]="false"
          >
            <ng-template ccaCelula="nome" let-x
              ><span>
                @if (x.emoji) {
                  <span aria-hidden="true">{{ x.emoji }} </span>
                }
                {{ x.nome }}</span
              ></ng-template
            >
            <ng-template ccaCelula="media" let-x>{{ x.media | nota }}</ng-template>
            <ng-template ccaCelula="acao" let-x>
              @if (x.semAvaliacao) {
                <cca-etiqueta>{{ t('notas.sem_criterios') }}</cca-etiqueta>
              } @else {
                <a
                  mat-stroked-button
                  [routerLink]="[x.chave]"
                  [attr.aria-label]="t('notas.abrir') + ': ' + x.nome"
                  >{{ t('notas.abrir') }}</a
                >
              }
            </ng-template>
          </cca-tabela>
          <p class="suave">{{ t('notas.faltando_ajuda') }}</p>
        </section>
        <section class="pilha">
          <h2>{{ t('notas.em_recuperacao') }}</h2>
          @if (d.recuperacao.length) {
            <cca-tabela
              [colunas]="colunasAluno"
              [linhas]="d.recuperacao"
              [titulo]="t('notas.em_recuperacao')"
              [termos]="termos"
            >
              <ng-template ccaCelula="nome" let-x
                ><a class="ir" [routerLink]="[x.turmaId, 'boletim', x.id]">{{
                  x.nome
                }}</a></ng-template
              >
              <ng-template ccaCelula="motivo" let-x>{{
                x.abaixo.length
                  ? t('notas.abaixo_minimo', { criterios: x.abaixo.join(', ') })
                  : t('notas.total_baixo', { total: x.total | nota })
              }}</ng-template>
              <ng-template ccaCelula="acao" let-x>
                <a
                  mat-stroked-button
                  [routerLink]="[x.turmaId, x.prova]"
                  [attr.aria-label]="t('notas.ver_prova') + ': ' + x.nome + ', ' + x.unidades"
                  >{{ t('notas.ver_prova') }}</a
                >
              </ng-template>
            </cca-tabela>
          } @else {
            <p class="suave">{{ t('notas.ninguem_recuperacao') }}</p>
          }
        </section>
      } @else if (pagina.error()) {
        <cca-estado tipo="erro"
          ><button mat-stroked-button (click)="pagina.reload()">
            {{ t('acoes.tentar_de_novo') }}
          </button></cca-estado
        >
      } @else {
        <cca-estado tipo="carregando" />
      }
    </ng-container>
  `,
})
export class PainelDeNotas {
  private readonly servico = inject(AvaliacoesService);
  protected readonly pagina = resource({ loader: () => this.servico.painel() });

  protected readonly colunasTurma: Coluna<TurmaNoPainel>[] = [
    { id: 'nome', rotulo: 'turmas.turma', valor: (x) => x.nome },
    { id: 'livro', rotulo: 'livros.nome', valor: (x) => x.livro, secundaria: true },
    { id: 'professor', rotulo: 'turmas.professor', valor: (x) => x.professor, secundaria: true },
    { id: 'media', rotulo: 'notas.media', valor: (x) => x.media ?? -1, numerica: true },
    {
      id: 'emRecuperacao',
      rotulo: 'notas.em_recuperacao',
      valor: (x) => x.emRecuperacao,
      numerica: true,
    },
    { id: 'faltando', rotulo: 'notas.faltando', valor: (x) => x.faltando, numerica: true },
    { id: 'acao', rotulo: 'livros.acoes' },
  ];
  protected readonly colunasAluno: Coluna<AlunoEmRecuperacao>[] = [
    { id: 'nome', rotulo: 'horarios.aluno', valor: (x) => x.nome },
    { id: 'turma', rotulo: 'turmas.turma', valor: (x) => x.turma },
    { id: 'unidades', rotulo: 'notas.unidades', valor: (x) => x.unidades },
    { id: 'motivo', rotulo: 'frequencia.motivo', valor: (x) => x.abaixo.join() },
    { id: 'acao', rotulo: 'livros.acoes' },
  ];
  protected readonly termos = (x: AlunoEmRecuperacao) => x.codigo;
}
