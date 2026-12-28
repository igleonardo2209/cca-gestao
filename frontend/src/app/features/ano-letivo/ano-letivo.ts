import { Component, computed, inject, linkedSignal, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { AvisosService } from '../../core/avisos.service';
import { SessaoService } from '../../core/sessao.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { DataLocalPipe } from '../../shared/formatos';
import { Celula, Coluna, Tabela } from '../../shared/tabela';
import { AnoLetivoService } from './ano-letivo.service';
import { JanelaAno } from './janelas';
import { AnoLetivo, TOM_ETAPA, TurmaNoAno } from './modelos';

/** Datas do ano e em que etapa do fechamento está cada turma. */
@Component({
  imports: [
    CabecalhoPagina,
    Celula,
    DataLocalPipe,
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
      <cca-cabecalho-pagina [titulo]="t('anos.titulo')" [descricao]="t('anos.descricao')">
        <a mat-stroked-button routerLink="/avaliacoes">{{ t('notas.voltar') }}</a>
        @if (podeEditar && anos.hasValue()) {
          <button mat-flat-button type="button" (click)="novo()">{{ t('anos.novo') }}</button>
        }
      </cca-cabecalho-pagina>
      @if (anos.hasValue() && pagina.hasValue()) {
        @let d = pagina.value();
        <section class="cartao periodo">
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>{{ t('turmas.ano') }}</mat-label>
            <select matNativeControl #escolha (change)="ano.set(+escolha.value)">
              @for (a of anos.value(); track a.ano) {
                <option [value]="a.ano" [selected]="a.ano === ano()">{{ a.ano }}</option>
              }
            </select>
          </mat-form-field>
          <span>{{
            t('anos.periodo', { inicio: d.inicio | dataLocal, fim: d.fim | dataLocal })
          }}</span>
          @if (podeEditar) {
            <button mat-button type="button" (click)="editar(d)">{{ t('anos.mudar') }}</button>
          }
        </section>
        <section class="pilha">
          <h2>{{ t('fechamento.titulo') }}</h2>
          @if (d.turmas.length) {
            <cca-tabela
              [colunas]="colunas"
              [linhas]="d.turmas"
              [titulo]="t('fechamento.titulo')"
              [buscavel]="false"
            >
              <ng-template ccaCelula="etapa" let-x>
                @if (x.semAvaliacao) {
                  <cca-etiqueta>{{ t('notas.sem_criterios') }}</cca-etiqueta>
                } @else {
                  <cca-etiqueta [tom]="x.semResultado ? 'neutro' : tons[etapa(x)]">{{
                    t('fechamento.' + (x.semResultado ? 'sem_resultado' : x.etapa))
                  }}</cca-etiqueta>
                }
              </ng-template>
              <ng-template ccaCelula="nome" let-x>
                @if (x.semAvaliacao) {
                  {{ x.nome }}
                } @else {
                  <a [routerLink]="['/avaliacoes', x.id]">{{ x.nome }}</a>
                }
              </ng-template>
            </cca-tabela>
            <p class="suave">{{ t('anos.tabela_ajuda') }}</p>
          } @else {
            <p class="suave">{{ t('anos.sem_turmas') }}</p>
          }
        </section>
      } @else if (anos.error() || pagina.error()) {
        <cca-estado tipo="erro"
          ><button mat-stroked-button (click)="recarregar()">
            {{ t('acoes.tentar_de_novo') }}
          </button></cca-estado
        >
      } @else {
        <cca-estado tipo="carregando" />
      }
    </ng-container>
  `,
  styles: `
    .periodo {
      display: flex;
      flex-wrap: wrap;
      gap: 12px 24px;
      align-items: center;
    }
    .periodo mat-form-field {
      width: 160px;
    }
  `,
})
export class PaginaAnoLetivo {
  private readonly servico = inject(AnoLetivoService);
  private readonly avisos = inject(AvisosService);
  private readonly janela = inject(MatDialog);
  protected readonly podeEditar = inject(SessaoService).pode('ano:editar');
  protected readonly tons = TOM_ETAPA;

  protected readonly anos = resource({ loader: () => this.servico.listar() });
  private readonly lista = computed(() => (this.anos.hasValue() ? this.anos.value() : []));
  /** Começa no ano corrente; sem ele, no mais recente. */
  protected readonly ano = linkedSignal<AnoLetivo[], number | undefined>({
    source: this.lista,
    computation: (anos, anterior) => {
      const quer = anterior?.value ?? new Date().getFullYear();
      return anos.find((a) => a.ano === quer)?.ano ?? anos[0]?.ano;
    },
  });
  protected readonly pagina = resource({
    params: () => this.ano(),
    loader: ({ params }) => this.servico.obter(params),
  });
  protected readonly colunas: Coluna<TurmaNoAno>[] = [
    { id: 'nome', rotulo: 'turmas.turma', valor: (x) => x.nome },
    { id: 'livro', rotulo: 'livros.nome', valor: (x) => x.livro, secundaria: true },
    { id: 'professor', rotulo: 'turmas.professor', valor: (x) => x.professor, secundaria: true },
    { id: 'etapa', rotulo: 'fechamento.etapa', valor: (x) => x.etapa },
    { id: 'aprovados', rotulo: 'anos.aprovados', valor: (x) => x.aprovados, numerica: true },
    { id: 'reprovados', rotulo: 'anos.reprovados', valor: (x) => x.reprovados, numerica: true },
    { id: 'pendentes', rotulo: 'anos.pendentes', valor: (x) => x.pendentes, numerica: true },
  ];
  protected readonly etapa = (x: TurmaNoAno) => x.etapa;

  protected recarregar(): void {
    this.anos.reload();
    this.pagina.reload();
  }
  protected novo(): Promise<void> {
    const ano = Math.max(new Date().getFullYear() - 1, ...this.lista().map((a) => a.ano)) + 1;
    return this.abrir({ ano, inicio: '', fim: '' }, true);
  }
  protected editar({ ano, inicio, fim }: AnoLetivo): Promise<void> {
    return this.abrir({ ano, inicio, fim }, false);
  }
  private async abrir(a: AnoLetivo, novo: boolean): Promise<void> {
    const ref = this.janela.open<JanelaAno, unknown, AnoLetivo>(JanelaAno, {
      data: { ...a, novo },
      width: '480px',
      maxWidth: '95vw',
    });
    const salvo = await firstValueFrom(ref.afterClosed());
    if (!salvo) return;
    this.avisos.sucesso('anos.salvo', { ano: salvo.ano });
    this.recarregar();
  }
}
