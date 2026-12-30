import { Component, computed, effect, inject, resource, untracked } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { mdiHeadset } from '@mdi/js';
import { SessaoService } from '../../core/sessao.service';
import { Estado } from '../../shared/estado';
import { Icone } from '../../shared/icone';
import { BotaoSom } from './botao-som';
import { ListaSolicitacoes } from './lista-solicitacoes';
import { emAberto, porPrioridade, setorDe } from './modelos';
import { NumerosSolicitacoes } from './numeros-solicitacoes';
import { SolicitacoesService } from './solicitacoes.service';

const NA_FILA = 5;
const MINHAS = 3;

/** No dashboard: a fila de quem atende, os pedidos de quem pediu e o botão de pedir. */
@Component({
  selector: 'cca-cartao-solicitacoes',
  imports: [
    BotaoSom,
    Estado,
    Icone,
    ListaSolicitacoes,
    MatButtonModule,
    NumerosSolicitacoes,
    RouterLink,
    TranslocoDirective,
  ],
  template: `
    <section class="cartao pilha" *transloco="let t">
      <div class="faixa">
        <span class="selo"><cca-icone [desenho]="icone" /></span>
        <div class="titulo">
          <h2>{{ t('cartoes.solicitacoes') }}</h2>
          <p>{{ t('solicitacoes.resumo_' + (setor ?? 'PROFESSOR')) }}</p>
        </div>
        <div class="acoes">
          <a mat-stroked-button routerLink="/solicitacoes">{{ t('solicitacoes.ver_todas') }}</a>
          <a mat-flat-button class="cheio" routerLink="/solicitacoes/nova">{{
            t('solicitacoes.nova')
          }}</a>
        </div>
      </div>
      @if (lista.hasValue()) {
        <cca-numeros-solicitacoes [itens]="contadas()" />
        @if (setor) {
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
        } @else if (!setor) {
          <p class="suave">{{ t('solicitacoes.convite') }}</p>
        }
        @if (setor) {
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
    section {
      --respiro: 20px;
      overflow: hidden;
      padding: var(--respiro);
      border: 2px solid light-dark(#0b2687, #3557c9);
      box-shadow: 0 6px 20px light-dark(#0b26872e, #0006);
    }
    /* Vai de borda a borda do cartão. */
    .faixa {
      display: flex;
      flex-wrap: wrap;
      gap: 12px 16px;
      align-items: center;
      margin: calc(-1 * var(--respiro)) calc(-1 * var(--respiro)) 0;
      padding: 18px var(--respiro);
      border-bottom: 4px solid #cb0a20;
      background: linear-gradient(100deg, #051740, #0b2f9e);
      color: #fff;

      h2,
      p {
        margin: 0;
        color: inherit;
      }
      h2 {
        font-size: 1.5rem;
      }
    }
    .titulo {
      flex: 1 1 200px;
    }
    .selo {
      display: grid;
      place-items: center;
      width: 48px;
      height: 48px;
      border-radius: 50%;
      background: #cb0a20;
    }
    .faixa .selo cca-icone {
      color: #fff;
    }
    .faixa .cheio {
      background-color: #fff;
    }
    .faixa a:not(.cheio) {
      background-color: transparent;
    }
    .faixa a {
      --mat-button-outlined-label-text-color: #fff;
      --mat-button-outlined-outline-color: #ffffffa6;
      --mat-button-outlined-state-layer-color: #fff;
      --mat-button-filled-container-color: #fff;
      --mat-button-filled-label-text-color: #0b2687;
      --mat-button-filled-state-layer-color: #0b2687;
    }
  `,
})
export class CartaoSolicitacoes {
  private readonly servico = inject(SolicitacoesService);
  protected readonly icone = mdiHeadset;
  protected readonly setor = setorDe(inject(SessaoService).atual()?.cargo ?? 'PROFESSOR');
  protected readonly naFila = NA_FILA;
  protected readonly lista = resource({ loader: () => this.servico.listar() });
  private readonly todas = computed(() =>
    this.lista.hasValue() ? [...this.lista.value()].sort(porPrioridade) : [],
  );
  /** Quem atende conta o que é do setor; a direção, tudo; os outros, o que pediram. */
  protected readonly contadas = computed(() =>
    this.todas().filter((s) => (this.setor ? s.podeAtender : s.minha)),
  );
  protected readonly fila = computed(() => this.contadas().filter((s) => emAberto(s.situacao)));
  protected readonly minhas = computed(() =>
    this.todas()
      // O que já está na fila não se repete aqui.
      .filter((s) => s.minha && !(this.setor && s.podeAtender))
      .slice(0, MINHAS),
  );

  constructor() {
    effect(() => {
      this.servico.novidade();
      untracked(() => this.lista.reload());
    });
  }
}
