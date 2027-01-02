import { Component, computed, inject, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { reais } from '../../shared/dinheiro';
import { Estado } from '../../shared/estado';
import { DataLocalPipe } from '../../shared/formatos';
import { Celula, Coluna, Tabela } from '../../shared/tabela';
import { Recorte, VerMais } from '../../shared/ver-mais';
import { SessaoService } from '../../core/sessao.service';
import { AbrirPedido } from './abrir-pedido';
import { PedidoDeLivro } from './modelos';
import { ProximoLivroService } from './proximo-livro.service';

type Filtro = 'FALTA' | 'SOLICITADO';

/** Os alunos das turmas perto do fim do livro: quem falta pedir o próximo e quem já pediu. */
@Component({
  imports: [
    CabecalhoPagina,
    Celula,
    DataLocalPipe,
    Estado,
    MatButtonModule,
    RouterLink,
    Tabela,
    TranslocoDirective,
    VerMais,
  ],
  template: `
    <ng-container *transloco="let t">
      <cca-cabecalho-pagina
        [titulo]="t('proximo_livro.titulo')"
        [descricao]="t('proximo_livro.descricao', { n: 80 })"
      />
      @if (painel.hasValue()) {
        @let d = painel.value();
        @if (d.semTotal.length) {
          <section class="cartao pilha" aria-labelledby="titulo-sem-total">
            <h2 id="titulo-sem-total">{{ t('proximo_livro.sem_total') }}</h2>
            <p>{{ t('proximo_livro.sem_total_ajuda') }}</p>
            <ul #livros class="sem-total">
              @for (l of semTotal.visiveis(); track l.id) {
                <li>
                  @if (podeLivros) {
                    <a
                      mat-stroked-button
                      [routerLink]="['/materiais', l.id]"
                      [attr.aria-label]="t('andamento.cadastrar_total') + ': ' + l.nome"
                      >{{ l.nome }}</a
                    >
                  } @else {
                    {{ l.nome }}
                  }
                </li>
              }
            </ul>
            <cca-ver-mais [de]="semTotal" [titulo]="t('proximo_livro.sem_total')" [alvo]="livros" />
          </section>
        }
        <section class="cartao pilha" aria-labelledby="titulo-lista">
          <h2 id="titulo-lista">{{ t('proximo_livro.' + filtro()) }}</h2>
          <div class="numeros" role="group" [attr.aria-label]="t('alunos.situacao')">
            @for (f of filtros; track f) {
              <button type="button" [attr.aria-pressed]="filtro() === f" (click)="filtro.set(f)">
                <strong>{{ porSituacao()[f].length }}</strong>
                <span>{{ t('proximo_livro.' + f) }}</span>
              </button>
            }
          </div>
          @if (porSituacao()[filtro()].length) {
            <cca-tabela
              [colunas]="colunas()"
              [linhas]="porSituacao()[filtro()]"
              [titulo]="t('proximo_livro.' + filtro())"
            >
              <ng-template ccaCelula="aluno" let-x>
                <a class="ir" [routerLink]="['/alunos', x.alunoId]">{{ x.aluno }}</a>
                <span class="suave">({{ x.codigo }})</span>
              </ng-template>
              <ng-template ccaCelula="data" let-x>{{ x.compra.data | dataLocal }}</ng-template>
              <ng-template ccaCelula="acao" let-x>
                @if (x.compra) {
                  <button
                    mat-stroked-button
                    type="button"
                    [attr.aria-label]="
                      t('proximo_livro.corrigir') + ': ' + x.aluno + ', ' + x.livro
                    "
                    (click)="abrir(x)"
                  >
                    {{ t('proximo_livro.corrigir') }}
                  </button>
                } @else {
                  <button
                    mat-flat-button
                    type="button"
                    [attr.aria-label]="t('proximo_livro.solicitar') + ': ' + x.aluno"
                    (click)="abrir(x)"
                  >
                    {{ t('proximo_livro.solicitar') }}
                  </button>
                }
              </ng-template>
            </cca-tabela>
          } @else {
            <p>{{ t('proximo_livro.vazio_' + filtro(), { n: d.minimo }) }}</p>
          }
        </section>
      } @else if (painel.isLoading()) {
        <cca-estado tipo="carregando" />
      } @else {
        <cca-estado tipo="erro"
          ><button mat-stroked-button type="button" (click)="painel.reload()">
            {{ t('acoes.tentar_de_novo') }}
          </button></cca-estado
        >
      }
    </ng-container>
  `,
  styles: `
    cca-tabela button {
      white-space: nowrap;
    }
    .sem-total {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .numeros {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 170px), 1fr));
      gap: 12px;
    }
    .numeros button {
      display: grid;
      gap: 2px;
      min-height: 72px;
      padding: 12px 16px;
      border: 1px solid var(--linha);
      border-radius: 12px;
      background: var(--superficie);
      color: var(--texto);
      font: inherit;
      text-align: left;
      cursor: pointer;
    }
    .numeros button:hover {
      background: var(--realce);
    }
    .numeros button[aria-pressed='true'] {
      border-color: var(--primaria);
      box-shadow: inset 0 0 0 1px var(--primaria);
    }
    .numeros strong {
      font-size: 1.5rem;
    }
  `,
})
export class ProximoLivro {
  private readonly servico = inject(ProximoLivroService);
  private readonly pedido = inject(AbrirPedido);
  private readonly t = inject(TranslocoService);
  protected readonly podeLivros = inject(SessaoService).pode('materiais:editar');
  protected readonly filtros: Filtro[] = ['FALTA', 'SOLICITADO'];
  protected readonly filtro = signal<Filtro>('FALTA');
  protected readonly painel = resource({ loader: () => this.servico.painel() });
  private readonly dados = computed(() =>
    this.painel.hasValue() ? this.painel.value() : undefined,
  );
  protected readonly porSituacao = computed((): Record<Filtro, PedidoDeLivro[]> => {
    const l = this.dados()?.pedidos ?? [];
    return { FALTA: l.filter((p) => !p.compra), SOLICITADO: l.filter((p) => p.compra) };
  });
  protected readonly semTotal = new Recorte(
    () => this.dados()?.semTotal ?? [],
    () => 6,
  );

  private readonly aluno: Coluna<PedidoDeLivro> = {
    id: 'aluno',
    rotulo: 'horarios.aluno',
    valor: (x) => `${x.aluno} (${x.codigo})`,
  };
  private readonly turma: Coluna<PedidoDeLivro> = {
    id: 'turma',
    rotulo: 'turmas.turma',
    valor: (x) => (x.turma ? `${x.emoji} ${x.turma}` : '–'),
  };
  private readonly livro: Coluna<PedidoDeLivro> = {
    id: 'livro',
    rotulo: 'proximo_livro.livro',
    valor: (x) => x.livro || this.t.translate('proximo_livro.escolher'),
  };
  private readonly acao: Coluna<PedidoDeLivro> = { id: 'acao', rotulo: 'livros.acoes' };
  protected readonly colunas = computed((): Coluna<PedidoDeLivro>[] =>
    this.filtro() === 'FALTA'
      ? [
          this.aluno,
          this.turma,
          {
            id: 'feito',
            rotulo: 'proximo_livro.feito',
            valor: (x) => (x.percentual === null ? '–' : `${Math.floor(x.percentual)}%`),
            secundaria: true,
          },
          this.livro,
          this.acao,
        ]
      : [
          this.aluno,
          { ...this.livro, rotulo: 'proximo_livro.livro_comprado' },
          {
            id: 'valor',
            rotulo: 'proximo_livro.valor_curto',
            valor: (x) => `R$ ${reais(x.compra!.valor)}`,
          },
          { id: 'pagador', rotulo: 'proximo_livro.pagador', valor: (x) => x.compra!.pagador },
          {
            id: 'forma',
            rotulo: 'proximo_livro.forma_curta',
            valor: (x) => this.t.translate(`proximo_livro.f_${x.compra!.forma}`),
            secundaria: true,
          },
          { id: 'data', rotulo: 'proximo_livro.data', valor: (x) => x.compra!.data },
          this.acao,
        ],
  );

  protected async abrir(p: PedidoDeLivro): Promise<void> {
    const novo = await this.pedido.abrir(p);
    if (novo) this.painel.set(novo);
  }
}
