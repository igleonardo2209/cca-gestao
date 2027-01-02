import {
  Component,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  resource,
  signal,
  untracked,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { SessaoService } from '../../core/sessao.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Estado } from '../../shared/estado';
import { BotaoSom } from './botao-som';
import { ListaSolicitacoes } from './lista-solicitacoes';
import { acompanha, emAberto, porAcompanhar, porPrioridade, setorDe, Solicitacao } from './modelos';
import { CONTADAS } from '../../shared/numeros-situacao';
import { NumerosSolicitacoes } from './numeros-solicitacoes';
import { SolicitacoesService } from './solicitacoes.service';

const PAGINA = 20;
type Aba = 'todas' | 'para_atender' | 'minhas';
const DA_ABA: Record<Aba, (s: Solicitacao) => boolean> = {
  para_atender: (s) => s.paraMim,
  minhas: (s) => s.minha,
  todas: () => true,
};

/** Todas as solicitações ao alcance da pessoa: as que atende, as que fez e, para a direção, as demais. */
@Component({
  imports: [
    BotaoSom,
    CabecalhoPagina,
    Estado,
    ListaSolicitacoes,
    MatButtonModule,
    NumerosSolicitacoes,
    RouterLink,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      <cca-cabecalho-pagina
        [titulo]="t('modulos.solicitacoes')"
        [descricao]="t('solicitacoes.descricao')"
      >
        @if (setor) {
          <cca-botao-som />
        }
        <a mat-flat-button routerLink="/solicitacoes/nova">{{ t('solicitacoes.nova') }}</a>
      </cca-cabecalho-pagina>
      @if (lista.hasValue()) {
        @if (abas.length > 1) {
          <div class="acoes abas" role="group" [attr.aria-label]="t('notificacoes.mostrar')">
            @for (a of abas; track a) {
              <button
                mat-stroked-button
                type="button"
                [attr.aria-pressed]="aba() === a"
                (click)="aba.set(a)"
              >
                {{ t('solicitacoes.' + a) }} ({{ abertasDe(a) }})
              </button>
            }
          </div>
        }
        @if (setor) {
          <cca-numeros-solicitacoes [itens]="daAba()" [escolhida]="contada()" />
        }
        @if (contada(); as c) {
          <section class="cartao pilha" aria-labelledby="titulo-situacao">
            <div class="topo">
              <h2 id="titulo-situacao">{{ t('solicitacoes.total_' + c) }}</h2>
              <a mat-stroked-button routerLink="/solicitacoes">{{
                t('solicitacoes.mostrar_todas')
              }}</a>
            </div>
            @if (daSituacao().length) {
              <cca-lista-solicitacoes
                [itens]="daSituacao().slice(0, limite())"
                (mudou)="lista.reload()"
              />
              @if (daSituacao().length > limite()) {
                <div>
                  <button mat-stroked-button type="button" (click)="limite.set(limite() + pagina)">
                    {{ t('reposicoes.mais') }}
                  </button>
                </div>
              }
            } @else {
              <cca-estado tipo="vazio" [mensagem]="t('solicitacoes.nenhuma')" />
            }
          </section>
        } @else {
          <section class="cartao pilha" aria-labelledby="titulo-abertas">
            <h2 id="titulo-abertas">
              {{ t('solicitacoes.' + (aba() === 'minhas' ? 'acompanhar' : 'abertas')) }}
            </h2>
            @if (abertas().length) {
              <cca-lista-solicitacoes [itens]="abertas()" (mudou)="lista.reload()" />
            } @else {
              <cca-estado tipo="vazio" [mensagem]="t('solicitacoes.sem_abertas')" />
            }
          </section>
          @if (encerradas().length) {
            <section class="cartao pilha" aria-labelledby="titulo-encerradas">
              <h2 id="titulo-encerradas">{{ t('solicitacoes.encerradas') }}</h2>
              <cca-lista-solicitacoes
                [itens]="encerradas().slice(0, limite())"
                (mudou)="lista.reload()"
              />
              @if (encerradas().length > limite()) {
                <div>
                  <button mat-stroked-button type="button" (click)="limite.set(limite() + pagina)">
                    {{ t('reposicoes.mais') }}
                  </button>
                </div>
              }
            </section>
          }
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
    </ng-container>
  `,
  styles: `
    .abas {
      margin-bottom: 20px;
    }
    .abas [aria-pressed='true'] {
      background: var(--realce);
      box-shadow: inset 0 0 0 1px var(--primaria);
    }
    section {
      margin-top: 20px;
    }
  `,
})
export class PaginaSolicitacoes {
  private readonly servico = inject(SolicitacoesService);
  protected readonly pagina = PAGINA;
  protected readonly setor = setorDe(inject(SessaoService).atual()?.cargo ?? 'PROFESSOR');
  protected readonly abas: Aba[] =
    this.setor === 'DIRECAO'
      ? ['todas', 'para_atender', 'minhas']
      : this.setor
        ? ['para_atender', 'minhas']
        : ['minhas'];
  protected readonly aba = signal<Aba>(this.abas[0]);
  protected readonly limite = linkedSignal({
    source: () => [this.aba(), this.situacao()],
    computation: () => PAGINA,
  });
  protected readonly lista = resource({ loader: () => this.servico.listar() });
  protected readonly daAba = computed(() =>
    this.lista.hasValue()
      ? this.lista
          .value()
          .filter(DA_ABA[this.aba()])
          .sort(this.aba() === 'minhas' ? porAcompanhar : porPrioridade)
      : [],
  );
  /** Do endereço: a situação tocada nos números. */
  readonly situacao = input<string>();
  protected readonly contada = computed(() =>
    this.setor ? (CONTADAS.find((c) => c === this.situacao()) ?? null) : null,
  );
  protected readonly daSituacao = computed(() =>
    this.daAba().filter((s) => s.situacao === this.contada()),
  );
  protected readonly abertas = computed(() =>
    this.daAba().filter((s) => this.falta(this.aba(), s)),
  );
  protected readonly encerradas = computed(() =>
    this.daAba().filter((s) => !this.falta(this.aba(), s)),
  );

  constructor() {
    effect(() => {
      this.servico.novidade();
      untracked(() => this.lista.reload());
    });
  }
  protected abertasDe(a: Aba): number {
    return this.lista.value()!.filter((s) => DA_ABA[a](s) && this.falta(a, s)).length;
  }
  /** Nas próprias, a realizada só vai para as encerradas depois de finalizada. */
  private falta = (a: Aba, s: Solicitacao): boolean =>
    a === 'minhas' ? acompanha(s) : emAberto(s.situacao);
}
