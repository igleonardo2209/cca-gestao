import { Component, computed, inject, input, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { TranslocoDirective } from '@jsverse/transloco';
import { Estado } from '../../shared/estado';
import { hojeIso } from '../../shared/formatos';
import { abrirThematic, ListaThematic } from './lista-thematic';
import { ThematicService } from './thematic.service';

/** Na ficha da turma: os dias marcados, os temas e as notas de cada Thematic Class. */
@Component({
  selector: 'cca-thematic-turma',
  imports: [Estado, ListaThematic, MatButtonModule, TranslocoDirective],
  template: `
    <section class="cartao pilha" aria-labelledby="titulo-thematic" *transloco="let t">
      <div class="topo">
        <h2 id="titulo-thematic">{{ t('modulos.thematic') }}</h2>
        @if (dados()?.podeMarcar) {
          <button mat-flat-button type="button" (click)="marcar()">
            {{ t('thematic.marcar') }}
          </button>
        }
      </div>
      @if (dados(); as d) {
        <p class="suave">
          {{ t(d.unidades.length ? 'thematic.ajuda' : 'thematic.sem_nota') }}
        </p>
        @if (proximas().length) {
          <h3>{{ t('thematic.proximas') }}</h3>
          <cca-lista-thematic
            [lista]="proximas()"
            [variosLivros]="variosLivros()"
            (mudou)="pagina.reload()"
          />
        }
        @if (passadas().length) {
          <h3>{{ t('thematic.passadas') }}</h3>
          <cca-lista-thematic
            [lista]="passadas()"
            [variosLivros]="variosLivros()"
            (mudou)="pagina.reload()"
          />
        }
        @if (!d.lista.length) {
          <p class="suave">{{ t('thematic.nenhuma') }}</p>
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
    </section>
  `,
})
export class ThematicTurma {
  private readonly servico = inject(ThematicService);
  private readonly janela = inject(MatDialog);
  readonly turmaId = input.required<number>();
  protected readonly pagina = resource({
    params: () => this.turmaId(),
    loader: ({ params }) => this.servico.daTurma(params),
  });
  protected readonly dados = computed(() =>
    this.pagina.hasValue() ? this.pagina.value() : undefined,
  );
  private readonly hoje = hojeIso();
  protected readonly proximas = computed(() =>
    (this.dados()?.lista ?? []).filter((x) => x.data >= this.hoje && !x.comNota).reverse(),
  );
  protected readonly passadas = computed(() =>
    (this.dados()?.lista ?? []).filter((x) => x.data < this.hoje || x.comNota),
  );
  protected readonly variosLivros = computed(
    () => new Set(this.dados()?.lista.map((x) => x.livro)).size > 1,
  );

  protected async marcar(): Promise<void> {
    const { unidades } = this.dados()!;
    if (await abrirThematic(this.janela, { turmaId: this.turmaId(), unidades }))
      this.pagina.reload();
  }
}
