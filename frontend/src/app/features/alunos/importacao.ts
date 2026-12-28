import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { DataLocalPipe, dataValida } from '../../shared/formatos';
import { Celula, Coluna, Tabela } from '../../shared/tabela';
import { AlunosService } from './alunos.service';
import { LinhaImportacao, ResultadoImportacao } from './modelos';

const pronta = (l: LinhaImportacao) => !l.erros.length && !l.duplicado;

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
        [titulo]="t('importacao.titulo')"
        [descricao]="t('importacao.descricao')"
      >
        <a mat-stroked-button routerLink="/alunos">{{ t('alunos.voltar') }}</a>
      </cca-cabecalho-pagina>

      @if (resultado(); as r) {
        <section class="cartao pilha" role="status">
          <h2>{{ t('importacao.importados', { n: r.importados.length }) }}</h2>
          @if (r.ignorados) {
            <p>{{ t('importacao.ignorados', { n: r.ignorados }) }}</p>
          }
          <ul class="itens">
            @for (a of r.importados; track a.codigo) {
              <li>
                <span
                  ><strong>{{ a.nome }}</strong> <span class="suave">{{ a.codigo }}</span></span
                >
              </li>
            }
          </ul>
        </section>
        <div>
          <button mat-stroked-button (click)="recomecar()">{{ t('importacao.outra') }}</button>
        </div>
      } @else {
        <section class="cartao pilha">
          <p>{{ t('importacao.instrucoes') }}</p>
          <div>
            <button mat-stroked-button (click)="baixar()">{{ t('importacao.modelo') }}</button>
          </div>
          <label class="arquivo"
            ><strong>{{ t('importacao.arquivo') }}</strong>
            <input
              #arquivo
              type="file"
              accept=".xlsx"
              [disabled]="ocupado()"
              (change)="conferir(arquivo)"
            />
            <span class="suave">{{ t('importacao.arquivo_ajuda') }}</span>
          </label>
        </section>
        @if (ocupado()) {
          <cca-estado tipo="carregando" />
        } @else if (linhas(); as l) {
          <p role="status">
            <strong>{{ t('importacao.prontos', { n: prontas(), total: l.length }) }}</strong>
            {{ t('importacao.nada_gravado') }}
          </p>
          <cca-tabela [colunas]="colunas" [linhas]="l" [titulo]="t('importacao.previa')">
            <ng-template ccaCelula="nascimento" let-x>{{
              valida(x.dados.nascimento)
                ? (x.dados.nascimento | dataLocal)
                : x.dados.nascimento || '–'
            }}</ng-template>
            <ng-template ccaCelula="situacao" let-x>
              @if (pronta($any(x))) {
                <cca-etiqueta tom="sucesso">{{ t('importacao.ok') }}</cca-etiqueta>
              } @else {
                <span class="problemas">{{ problemas($any(x)) }}</span>
              }
            </ng-template>
          </cca-tabela>
          <div class="acoes">
            <button mat-flat-button [disabled]="!prontas()" (click)="importar()">
              {{ t('importacao.importar', { n: prontas() }) }}
            </button>
            <button mat-stroked-button (click)="recomecar()">{{ t('acoes.cancelar') }}</button>
          </div>
        }
      }
    </ng-container>
  `,
  styles: `
    .arquivo {
      display: grid;
      gap: 6px;
    }
    .arquivo input {
      max-width: 100%;
      min-height: 44px;
      font: inherit;
      color: inherit;
    }
    .problemas {
      color: var(--erro);
    }
  `,
})
export class Importacao {
  private readonly servico = inject(AlunosService);
  private readonly avisos = inject(AvisosService);
  private readonly t = inject(TranslocoService);
  protected readonly ocupado = signal(false);
  protected readonly linhas = signal<LinhaImportacao[] | null>(null);
  protected readonly resultado = signal<ResultadoImportacao | null>(null);
  protected readonly prontas = computed(() => this.linhas()?.filter(pronta).length ?? 0);
  protected readonly pronta = pronta;
  protected readonly valida = dataValida;
  protected readonly colunas: Coluna<LinhaImportacao>[] = [
    { id: 'linha', rotulo: 'importacao.linha', valor: (l) => l.numero, numerica: true },
    { id: 'nome', rotulo: 'pessoas.nome', valor: (l) => l.dados.nome || '–' },
    { id: 'nascimento', rotulo: 'pessoas.nascimento', valor: (l) => l.dados.nascimento },
    {
      id: 'responsavel',
      rotulo: 'importacao.responsavel',
      valor: (l) => l.dados.responsaveis[0]?.nome || '–',
      secundaria: true,
    },
    {
      id: 'situacao',
      rotulo: 'importacao.conferencia',
      valor: (l) => (pronta(l) ? this.t.translate('importacao.ok') : this.problemas(l)),
    },
  ];

  protected problemas(l: LinhaImportacao): string {
    const textos = l.erros.map((e) => this.t.translate<string>(`importacao.${e}`));
    if (l.duplicado === 'planilha') textos.push(this.t.translate('importacao.repetido'));
    else if (l.duplicado)
      textos.push(this.t.translate('importacao.ja_existe', { codigo: l.duplicado }));
    return textos.join(' ');
  }

  protected async baixar(): Promise<void> {
    try {
      const url = URL.createObjectURL(await this.servico.modeloPlanilha());
      const a = Object.assign(document.createElement('a'), { href: url, download: 'alunos.xlsx' });
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (e) {
      this.avisos.erro(e);
    }
  }

  protected async conferir(campo: HTMLInputElement): Promise<void> {
    const arquivo = campo.files?.[0];
    if (!arquivo) return;
    this.linhas.set(null);
    await this.executar(async () => this.linhas.set(await this.servico.conferirPlanilha(arquivo)));
    // Permite escolher de novo o mesmo arquivo depois de corrigi-lo.
    campo.value = '';
  }

  protected importar(): Promise<void> {
    return this.executar(async () => {
      this.resultado.set(await this.servico.importar(this.linhas()!));
      this.linhas.set(null);
    });
  }

  protected recomecar(): void {
    this.linhas.set(null);
    this.resultado.set(null);
  }

  private async executar(acao: () => Promise<void>): Promise<void> {
    this.ocupado.set(true);
    try {
      await acao();
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupado.set(false);
    }
  }
}
