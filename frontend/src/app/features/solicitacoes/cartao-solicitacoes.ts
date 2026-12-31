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
import { acompanha, emAberto, porAcompanhar, porPrioridade, setorDe } from './modelos';
import { NumerosSolicitacoes } from './numeros-solicitacoes';
import { SolicitacoesService } from './solicitacoes.service';

const NA_FILA = 5;
const MINHAS = 5;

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
      <div class="topo">
        <span class="selo"><cca-icone [desenho]="icone" /></span>
        <div class="titulo">
          <h2>{{ t('cartoes.solicitacoes') }}</h2>
          <p class="suave">{{ t('solicitacoes.resumo_' + (setor ?? 'PROFESSOR')) }}</p>
        </div>
        <div class="acoes">
          <a mat-stroked-button routerLink="/solicitacoes">{{ t('solicitacoes.ver_todas') }}</a>
          <a mat-flat-button routerLink="/solicitacoes/nova">{{ t('solicitacoes.nova') }}</a>
        </div>
      </div>
      @if (lista.hasValue()) {
        @if (setor) {
          <cca-numeros-solicitacoes [itens]="contadas()" />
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
            <cca-lista-solicitacoes [itens]="minhas()" (mudou)="lista.reload()" />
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
    /* O mesmo traço do cartão da próxima aula. */
    section {
      border-left: 5px solid var(--primaria);
    }
    .topo {
      align-items: center;
    }
    .titulo {
      flex: 1 1 200px;
    }
    .selo {
      display: grid;
      place-items: center;
      width: 44px;
      height: 44px;
      border-radius: 12px;
      background: var(--azul-selo);
    }
    .selo cca-icone {
      color: var(--azul);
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
  /** Quem atende conta o que é do setor; a direção, tudo. O professor não vê os números (D135). */
  protected readonly contadas = computed(() => this.todas().filter((s) => s.podeAtender));
  protected readonly fila = computed(() => this.contadas().filter((s) => emAberto(s.situacao)));
  protected readonly minhas = computed(() =>
    this.todas()
      // O que já está na fila não se repete aqui.
      .filter((s) => s.minha && acompanha(s) && !(s.podeAtender && emAberto(s.situacao)))
      .sort(porAcompanhar)
      .slice(0, MINHAS),
  );

  constructor() {
    effect(() => {
      this.servico.novidade();
      untracked(() => this.lista.reload());
    });
  }
}
