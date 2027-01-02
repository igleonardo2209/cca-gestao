import { buscar, palavras } from '../../shared/buscar';
import { Component, computed, inject, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslocoDirective } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Estado } from '../../shared/estado';
import { JanelaDias } from './janela-dias';
import { ListaThematic } from './lista-thematic';
import { ThematicClass, TurmaThematic } from './modelos';
import { ThematicService } from './thematic.service';

const PAGINA = 20;

/** Os dias de Thematic Class de todas as turmas ao alcance da pessoa. */
@Component({
  imports: [
    CabecalhoPagina,
    Estado,
    ListaThematic,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      <cca-cabecalho-pagina [titulo]="t('modulos.thematic')" [descricao]="t('thematic.descricao')">
        @if (dados()?.podeMarcar) {
          <button mat-flat-button type="button" (click)="definir()">
            {{ t('thematic.definir') }}
          </button>
        }
      </cca-cabecalho-pagina>
      @if (dados()) {
        <mat-form-field class="busca" appearance="outline" subscriptSizing="dynamic">
          <mat-label>{{ t('thematic.buscar') }}</mat-label>
          <input
            matInput
            type="search"
            autocomplete="off"
            [value]="busca()"
            (input)="buscar($any($event.target).value)"
          />
        </mat-form-field>
        <section class="cartao pilha" aria-labelledby="titulo-proximas">
          <h2 id="titulo-proximas">{{ t('thematic.proximas') }}</h2>
          @if (proximas().length) {
            <cca-lista-thematic [lista]="proximas()" [comTurma]="true" (mudou)="painel.reload()" />
          } @else {
            <cca-estado
              tipo="vazio"
              [mensagem]="
                busca() ? t('tabela.nada', { termo: busca() }) : t('thematic.nenhuma_marcada')
              "
            />
          }
        </section>
        @if (passadas().length) {
          <section class="cartao pilha" aria-labelledby="titulo-passadas">
            <h2 id="titulo-passadas">{{ t('thematic.passadas') }}</h2>
            <cca-lista-thematic
              [lista]="passadas().slice(0, limite())"
              [comTurma]="true"
              (mudou)="painel.reload()"
            />
            @if (passadas().length > limite()) {
              <div>
                <button mat-stroked-button type="button" (click)="limite.set(limite() + pagina)">
                  {{ t('reposicoes.mais') }}
                </button>
              </div>
            }
          </section>
        }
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
    .busca {
      width: 100%;
      max-width: 460px;
      margin-bottom: 20px;
    }
    section + section {
      margin-top: 20px;
    }
  `,
})
export class PaginaThematic {
  private readonly servico = inject(ThematicService);
  private readonly janela = inject(MatDialog);
  protected readonly pagina = PAGINA;
  protected readonly limite = signal(PAGINA);
  protected readonly busca = signal('');
  protected readonly painel = resource({ loader: () => this.servico.listar() });
  protected readonly dados = computed(() =>
    this.painel.hasValue() ? this.painel.value() : undefined,
  );
  /** As duas listas juntas: se o nome aparece em uma, a outra não mostra achados por tema ou livro. */
  private readonly achadas = computed(() => {
    const d = this.dados();
    return new Set(
      buscar(
        d ? [...d.proximas, ...d.passadas] : [],
        this.busca(),
        (x) => x.turma,
        (x) => [x.tema, x.livro, ...palavras(x.tema ?? '')],
      ),
    );
  });
  private readonly achar = (lista: ThematicClass[] = []) =>
    lista.filter((x) => this.achadas().has(x));
  protected readonly proximas = computed(() => this.achar(this.dados()?.proximas));
  protected readonly passadas = computed(() => this.achar(this.dados()?.passadas));

  protected buscar(termo: string): void {
    this.busca.set(termo);
    this.limite.set(PAGINA);
  }
  protected async definir(): Promise<void> {
    const salvou = await firstValueFrom(
      this.janela
        .open<JanelaDias, TurmaThematic[], boolean>(JanelaDias, {
          data: this.dados()!.turmas,
          width: '640px',
          maxWidth: '95vw',
        })
        .afterClosed(),
    );
    if (salvou) this.painel.reload();
  }
}
