import {
  CdkDrag,
  CdkDragDrop,
  CdkDragHandle,
  CdkDropList,
  moveItemInArray,
} from '@angular/cdk/drag-drop';
import { Component, computed, inject, input, model, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { TranslocoDirective } from '@jsverse/transloco';
import { mdiArrowDown, mdiArrowUp, mdiClose, mdiDrag, mdiPlus } from '@mdi/js';
import { SessaoService } from '../../core/sessao.service';
import { Icone } from '../../shared/icone';
import { disponiveis } from './catalogo';
import { ItemPainel, PreferenciasPainel, Tamanho } from './modelos';

/** Escolha, ordem e tamanho dos cartões. Os botões de mover fazem o mesmo que arrastar. */
@Component({
  selector: 'cca-personalizar',
  imports: [CdkDrag, CdkDragHandle, CdkDropList, Icone, MatButtonModule, TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
      <section class="cartao pilha">
        <div class="topo">
          <div>
            <h2>{{ t('painel.personalizar') }}</h2>
            <p class="suave">{{ t('painel.personalizar_ajuda') }}</p>
          </div>
          <div class="acoes">
            <button
              mat-stroked-button
              type="button"
              [disabled]="ocupado()"
              (click)="restaurar.emit()"
            >
              {{ t('painel.restaurar') }}
            </button>
            <button mat-stroked-button type="button" (click)="cancelar.emit()">
              {{ t('acoes.cancelar') }}
            </button>
            <button mat-flat-button type="button" [disabled]="ocupado()" (click)="salvar.emit()">
              {{ t('painel.salvar') }}
            </button>
          </div>
        </div>
        <ul
          class="painel-grade"
          cdkDropList
          cdkDropListOrientation="mixed"
          (cdkDropListDropped)="soltar($event)"
        >
          @for (i of escolha().itens; track i.id; let n = $index, fim = $last) {
            @let nome = t('cartoes.' + i.id);
            <li cdkDrag [class]="'peca ' + i.tamanho">
              <span class="alca" cdkDragHandle><cca-icone [desenho]="icones.arrastar" /></span>
              <strong>{{ nome }}</strong>
              <span class="botoes">
                @if (tamanhos(i.id).length > 1) {
                  <button
                    mat-stroked-button
                    type="button"
                    [attr.aria-label]="
                      t('painel.tamanho_' + i.tamanho) +
                      ', ' +
                      t('painel.mudar_tamanho') +
                      ': ' +
                      nome
                    "
                    (click)="redimensionar(i)"
                  >
                    {{ t('painel.tamanho_' + i.tamanho) }}
                  </button>
                }
                <button
                  mat-icon-button
                  type="button"
                  [disabled]="n === 0"
                  [attr.aria-label]="t('painel.antes') + ': ' + nome"
                  (click)="mover(n, n - 1)"
                >
                  <cca-icone [desenho]="icones.antes" />
                </button>
                <button
                  mat-icon-button
                  type="button"
                  [disabled]="fim"
                  [attr.aria-label]="t('painel.depois') + ': ' + nome"
                  (click)="mover(n, n + 1)"
                >
                  <cca-icone [desenho]="icones.depois" />
                </button>
                <button
                  mat-icon-button
                  type="button"
                  [attr.aria-label]="t('painel.remover') + ': ' + nome"
                  (click)="remover(i.id)"
                >
                  <cca-icone [desenho]="icones.remover" />
                </button>
              </span>
            </li>
          } @empty {
            <li class="suave vazio">{{ t('painel.sem_itens') }}</li>
          }
        </ul>
      </section>
      <section class="cartao pilha">
        <h2>{{ t('painel.adicionar') }}</h2>
        <div class="fichas">
          @for (i of fora(); track i.id) {
            <button
              mat-stroked-button
              type="button"
              [attr.aria-label]="t('painel.adicionar') + ': ' + t('cartoes.' + i.id)"
              (click)="incluir(i.id, i.tamanhos[0])"
            >
              <cca-icone matButtonIcon [desenho]="icones.incluir" />{{ t('cartoes.' + i.id) }}
            </button>
          } @empty {
            <p class="suave">{{ t('painel.tudo_visivel') }}</p>
          }
        </div>
      </section>
      <fieldset class="cartao">
        <legend>
          <h2>{{ t('cartoes.atalhos') }}</h2>
        </legend>
        <p class="suave">{{ t('painel.atalhos_ajuda') }}</p>
        <div class="fichas">
          @for (m of modulos(); track m.id) {
            <label
              ><input
                type="checkbox"
                [checked]="escolha().atalhos.includes(m.id)"
                (change)="alternar(m.id)"
              />{{ t('modulos.' + m.id) }}</label
            >
          }
        </div>
      </fieldset>
    </ng-container>
  `,
  styles: `
    :host {
      display: grid;
      gap: 20px;
    }
    ul {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .peca {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      gap: 4px 8px;
      align-items: center;
      padding: 12px;
      border: 1px solid var(--contorno);
      border-radius: 12px;
      background: var(--superficie);
      overflow-wrap: anywhere;
    }
    .alca {
      display: grid;
      place-items: center;
      width: 32px;
      height: 44px;
      color: var(--suave);
      cursor: grab;
      touch-action: none;
    }
    .botoes {
      display: flex;
      flex-wrap: wrap;
      grid-column: 1 / -1;
      justify-content: flex-end;
    }
    .cdk-drag-preview {
      list-style: none;
      box-shadow: 0 8px 24px rgb(0 0 0 / 25%);
    }
    .cdk-drag-placeholder {
      opacity: 0.35;
    }
    /* Sem animar a soltura: a ordem só seria gravada no fim dela, e um toque nesse meio-tempo a embaralhava. */
    .cdk-drop-list-dragging .peca:not(.cdk-drag-placeholder) {
      transition: transform 0.2s;
    }
    .vazio {
      grid-column: 1 / -1;
    }
    .fichas {
      display: flex;
      flex-wrap: wrap;
      gap: 8px 12px;
    }
    fieldset {
      min-width: 0;
      margin: 0;
    }
    legend {
      float: left;
      width: 100%;
      padding: 0;
    }
    legend + * {
      clear: both;
    }
    label {
      display: flex;
      align-items: center;
      gap: 8px;
      min-height: 44px;
      margin-right: 12px;
      cursor: pointer;
    }
    input {
      width: 20px;
      height: 20px;
      accent-color: var(--primaria);
    }
  `,
})
export class Personalizar {
  private readonly sessao = inject(SessaoService);
  readonly escolha = model.required<PreferenciasPainel>();
  readonly ocupado = input(false);
  readonly salvar = output();
  readonly cancelar = output();
  readonly restaurar = output();

  protected readonly icones = {
    arrastar: mdiDrag,
    antes: mdiArrowUp,
    depois: mdiArrowDown,
    remover: mdiClose,
    incluir: mdiPlus,
  };
  private readonly catalogo = disponiveis(this.sessao);
  protected readonly fora = computed(() =>
    this.catalogo.filter((c) => !this.escolha().itens.some((i) => i.id === c.id)),
  );
  protected readonly modulos = computed(() =>
    this.sessao
      .menu()
      .flatMap((g) => g.itens)
      .filter((i) => i.disponivel && i.id !== 'dashboard'),
  );
  protected readonly tamanhos = (id: string): Tamanho[] =>
    this.catalogo.find((c) => c.id === id)?.tamanhos ?? [];

  private mudar(itens: ItemPainel[]): void {
    this.escolha.update((e) => ({ ...e, itens }));
  }
  protected mover(de: number, para: number): void {
    const itens = [...this.escolha().itens];
    moveItemInArray(itens, de, para);
    this.mudar(itens);
  }
  protected soltar(e: CdkDragDrop<unknown>): void {
    this.mover(e.previousIndex, e.currentIndex);
  }
  protected redimensionar({ id, tamanho }: ItemPainel): void {
    const opcoes = this.tamanhos(id);
    const proximo = opcoes[(opcoes.indexOf(tamanho) + 1) % opcoes.length];
    this.mudar(this.escolha().itens.map((i) => (i.id === id ? { id, tamanho: proximo } : i)));
  }
  protected remover(id: string): void {
    this.mudar(this.escolha().itens.filter((i) => i.id !== id));
  }
  protected incluir(id: string, tamanho: Tamanho): void {
    this.mudar([...this.escolha().itens, { id, tamanho }]);
  }
  protected alternar(id: string): void {
    this.escolha.update((e) => ({
      ...e,
      atalhos: e.atalhos.includes(id) ? e.atalhos.filter((a) => a !== id) : [...e.atalhos, id],
    }));
  }
}
