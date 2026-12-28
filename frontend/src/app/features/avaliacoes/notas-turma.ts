import { Component, inject, input, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { FechamentoDaTurma } from '../ano-letivo/fechamento';
import { AvaliacoesService } from './avaliacoes.service';
import { TOM_LIVRO } from './modelos';
import { NotaPipe } from './nota';

/** A turma inteira: um aluno por linha, uma prova por coluna. O título da coluna abre o lançamento. */
@Component({
  imports: [
    CabecalhoPagina,
    Estado,
    Etiqueta,
    FechamentoDaTurma,
    MatButtonModule,
    NotaPipe,
    RouterLink,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      @if (pagina.hasValue()) {
        @let x = pagina.value();
        <cca-cabecalho-pagina
          [titulo]="t('notas.de', { nome: x.nome })"
          [descricao]="x.livro + ' · ' + x.professor"
        >
          <a mat-stroked-button routerLink="/avaliacoes">{{ t('notas.voltar') }}</a>
        </cca-cabecalho-pagina>
        @if (x.livros.length > 1) {
          <nav class="livros" [attr.aria-label]="t('turmas.livros')">
            @for (l of x.livros; track l.chave) {
              <a
                mat-stroked-button
                [routerLink]="['/avaliacoes', l.chave]"
                [attr.aria-current]="l.chave === x.chave ? 'page' : null"
                >{{ l.livro }}{{ l.atual ? '' : ' (' + t('turmas.livro_anterior') + ')' }}</a
              >
            }
          </nav>
        }
        @if (x.semAvaliacao) {
          <p class="cartao">{{ t('turmas.sem_avaliacao') }}</p>
        } @else {
          <nav class="cartao pilha" aria-labelledby="provas">
            <div>
              <h2 id="provas">{{ t(x.podeLancar ? 'notas.escolha' : 'notas.escolha_ver') }}</h2>
              <p class="suave">{{ t('notas.unidades_ajuda') }}</p>
            </div>
            <div class="provas">
              @for (p of x.provas; track p; let i = $index) {
                <a
                  mat-stroked-button
                  [routerLink]="[i + 1]"
                  [attr.aria-label]="t('notas.unidades') + ' ' + p"
                  >{{ p }}</a
                >
              }
            </div>
          </nav>
          <section class="cartao pilha">
            <div>
              <h2>{{ t('notas.resultados') }}</h2>
              <p class="suave">{{ t('notas.legenda_grade', { media: x.mediaMinima }) }}</p>
            </div>
            @if (x.alunos.length) {
              <div
                class="rolagem"
                tabindex="0"
                role="region"
                [attr.aria-label]="t('notas.resultados')"
              >
                <table>
                  <thead>
                    <tr>
                      <th scope="col">{{ t('horarios.aluno') }}</th>
                      @for (p of x.provas; track p) {
                        <th scope="col" class="n">{{ p }}</th>
                      }
                      <th scope="col" class="n">{{ t('notas.media') }}</th>
                      <th scope="col">{{ t('notas.situacao') }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (a of x.alunos; track a.id) {
                      <tr>
                        <th scope="row">
                          <a class="ir" [routerLink]="['boletim', a.id]">{{ a.nome }}</a>
                        </th>
                        @for (r of a.provas; track $index) {
                          <td class="n" [class]="r.situacao">
                            @if (r.situacao !== 'DISPENSADA') {
                              {{ r.total | nota }}
                            }
                            @if (r.situacao === 'RECUPERACAO') {
                              <abbr [title]="t('notas.RECUPERACAO')">R</abbr>
                            } @else if (r.situacao === 'PARCIAL') {
                              <abbr [title]="t('notas.PARCIAL')">…</abbr>
                            } @else if (r.situacao === 'DISPENSADA') {
                              <abbr class="suave" [title]="t('notas.DISPENSADA')">op</abbr>
                            }
                          </td>
                        }
                        <td class="n">
                          <strong>{{ a.media | nota }}</strong>
                        </td>
                        <td>
                          <cca-etiqueta [tom]="tons[a.situacao]">{{
                            t('notas.' + a.situacao)
                          }}</cca-etiqueta>
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
              <p class="suave">{{ t('notas.media_ajuda') }}</p>
            } @else {
              <p class="suave">{{ t('turmas.sem_alunos') }}</p>
            }
          </section>
          <cca-fechamento [turmaId]="x.chave" (mudou)="pagina.reload()" />
        }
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
  styles: `
    .livros {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .livros [aria-current] {
      background: var(--realce);
    }
    .provas {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(80px, 1fr));
      gap: 8px;
    }
    .provas a {
      padding-inline: 8px;
      white-space: nowrap;
    }
    .rolagem {
      overflow-x: auto;
      border: 1px solid var(--linha);
      border-radius: 8px;
    }
    table {
      border-collapse: collapse;
      width: 100%;
      font-size: 0.875rem;
    }
    th,
    td {
      padding: 10px 12px;
      text-align: left;
      border-bottom: 1px solid var(--linha);
      white-space: nowrap;
    }
    tbody tr:last-child > * {
      border-bottom: 0;
    }
    thead th {
      background: var(--realce);
    }
    th:first-child {
      position: sticky;
      left: 0;
      background: var(--superficie);
      white-space: normal;
      min-width: 120px;
    }
    thead th:first-child {
      background: var(--realce);
    }
    .n {
      text-align: right;
      font-variant-numeric: tabular-nums;
    }
    .RECUPERACAO {
      color: var(--erro);
      font-weight: 600;
    }
    .PARCIAL {
      color: var(--suave);
    }
    abbr {
      text-decoration: none;
    }
  `,
})
export class NotasDeUmaTurma {
  private readonly servico = inject(AvaliacoesService);
  readonly turmaId = input.required<string>();
  protected readonly tons = TOM_LIVRO;
  protected readonly pagina = resource({
    params: () => this.turmaId(),
    loader: ({ params }) => this.servico.turma(params),
  });
}
