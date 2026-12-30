import { Component, computed, effect, inject, resource, untracked } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { SessaoService } from '../../core/sessao.service';
import { Estado } from '../../shared/estado';
import { BotaoSom } from './botao-som';
import { ListaSolicitacoes } from './lista-solicitacoes';
import { emAberto, porPrioridade, setorDe } from './modelos';
import { SolicitacoesService } from './solicitacoes.service';

const NA_FILA = 5;
const MINHAS = 3;

/** No dashboard: a fila de quem atende, os pedidos de quem pediu e o botão de pedir. */
@Component({
  selector: 'cca-cartao-solicitacoes',
  imports: [BotaoSom, Estado, ListaSolicitacoes, MatButtonModule, RouterLink, TranslocoDirective],
  template: `
    <section class="cartao pilha" *transloco="let t">
      <div class="topo">
        <h2>
          {{ t('cartoes.solicitacoes') }}
          @if (fila().length) {
            <span class="conta"
              ><span class="so-leitor">{{ t('solicitacoes.para_atender') }}: </span
              >{{ fila().length }}</span
            >
          }
        </h2>
        <div class="acoes">
          <a mat-stroked-button routerLink="/solicitacoes">{{ t('solicitacoes.ver_todas') }}</a>
          <a mat-flat-button routerLink="/solicitacoes/nova">{{ t('solicitacoes.nova') }}</a>
        </div>
      </div>
      @if (lista.hasValue()) {
        @if (atende) {
          <div>
            <h3>{{ t('solicitacoes.para_atender') }}</h3>
            @if (fila().length) {
              <cca-lista-solicitacoes [itens]="fila().slice(0, naFila)" />
            } @else {
              <p class="suave">{{ t('solicitacoes.fila_vazia') }}</p>
            }
          </div>
        }
        @if (minhas().length) {
          <div>
            <h3>{{ t('solicitacoes.minhas') }}</h3>
            <cca-lista-solicitacoes [itens]="minhas()" />
          </div>
        } @else if (!atende) {
          <p class="suave">{{ t('solicitacoes.convite') }}</p>
        }
        @if (atende) {
          <div><cca-botao-som /></div>
        }
      } @else if (lista.error()) {
        <cca-estado tipo="erro"
          ><button mat-stroked-button type="button" (click)="lista.reload()">
            {{ t('acoes.tentar_de_novo') }}
          </button></cca-estado
        >
      } @else {
        <cca-estado tipo="carregando" />
      }
    </section>
  `,
  styles: `
    p {
      margin: 0;
    }
    .conta {
      display: inline-block;
      min-width: 24px;
      box-sizing: border-box;
      margin-left: 6px;
      padding: 0 7px;
      border-radius: 12px;
      background: #cb0a20;
      color: #fff;
      font-size: 0.875rem;
      line-height: 24px;
      text-align: center;
      vertical-align: middle;
    }
  `,
})
export class CartaoSolicitacoes {
  private readonly servico = inject(SolicitacoesService);
  protected readonly atende = !!setorDe(inject(SessaoService).atual()?.cargo ?? 'PROFESSOR');
  protected readonly naFila = NA_FILA;
  protected readonly lista = resource({ loader: () => this.servico.listar() });
  private readonly todas = computed(() =>
    this.lista.hasValue() ? [...this.lista.value()].sort(porPrioridade) : [],
  );
  protected readonly fila = computed(() =>
    this.todas().filter((s) => s.paraMim && emAberto(s.situacao)),
  );
  protected readonly minhas = computed(() =>
    this.todas()
      .filter((s) => s.minha)
      .slice(0, MINHAS),
  );

  constructor() {
    effect(() => {
      this.servico.novidade();
      untracked(() => this.lista.reload());
    });
  }
}
