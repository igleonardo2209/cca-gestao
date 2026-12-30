import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { Router } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Estado } from '../../shared/estado';
import { FiltroRapido, OpcaoFiltro } from '../../shared/filtro-rapido';
import { ListaNotificacoes } from './lista-notificacoes';
import { TipoAviso, TIPOS_AVISO, TIPOS_OPCIONAIS } from './modelos';
import { NotificacoesService } from './notificacoes.service';
import { porDia } from './por-dia';

const NAO_LIDAS = 'NAO_LIDAS';

/** Histórico e preferências. */
@Component({
  imports: [
    CabecalhoPagina,
    Estado,
    FiltroRapido,
    ListaNotificacoes,
    MatButtonModule,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      <cca-cabecalho-pagina
        [titulo]="t('notificacoes.titulo')"
        [descricao]="t('notificacoes.descricao')"
      >
        @if (servico.naoLidas()) {
          <button mat-stroked-button type="button" (click)="todasLidas()">
            {{ t('notificacoes.marcar_todas') }}
          </button>
        }
      </cca-cabecalho-pagina>
      @if (servico.central(); as c) {
        <section class="cartao pilha">
          <cca-filtro-rapido
            [rotulo]="t('notificacoes.mostrar')"
            [opcoes]="opcoes()"
            [ativo]="ativo()"
            (escolher)="filtrar($event)"
          />
          @for (g of grupos(); track g.nome) {
            <div class="dia">
              <h2>{{ t('notificacoes.' + g.nome) }}</h2>
              <cca-lista-notificacoes [itens]="g.itens" />
            </div>
          } @empty {
            <cca-estado
              tipo="vazio"
              [mensagem]="t(ativo() ? 'notificacoes.vazio_filtro' : 'notificacoes.vazio')"
            />
          }
        </section>
        @if (lista().length > limite()) {
          <button mat-stroked-button type="button" (click)="limite.set(limite() + passo)">
            {{ t('notificacoes.mostrar_mais') }}
          </button>
        }
        <details class="cartao">
          <summary>{{ t('notificacoes.preferencias') }}</summary>
          <p class="suave">{{ t('notificacoes.preferencias_ajuda') }}</p>
          <div class="grade" role="group" [attr.aria-label]="t('notificacoes.preferencias')">
            @for (x of opcionais; track x) {
              <label class="opcao"
                ><input
                  type="checkbox"
                  [checked]="!c.desligados.includes(x)"
                  (change)="alternar(x)"
                />{{ t('notificacoes.' + x) }}</label
              >
            }
          </div>
        </details>
      } @else if (servico.falhou()) {
        <cca-estado tipo="erro"
          ><button mat-stroked-button type="button" (click)="servico.atualizar()">
            {{ t('acoes.tentar_de_novo') }}
          </button></cca-estado
        >
      } @else {
        <cca-estado tipo="carregando" />
      }
    </ng-container>
  `,
  styles: `
    .dia {
      display: grid;
      gap: 10px;
    }
    h2 {
      margin: 0;
      color: var(--suave);
      font-size: 0.9375rem;
    }
    summary {
      min-height: 28px;
      font-weight: 600;
      cursor: pointer;
    }
  `,
})
export class PaginaNotificacoes {
  protected readonly servico = inject(NotificacoesService);
  private readonly avisos = inject(AvisosService);
  private readonly router = inject(Router);
  private readonly t = inject(TranslocoService);
  private readonly idioma = toSignal(this.t.selectTranslation());
  readonly tipo = input<string>();
  readonly naoLidas = input<string>();
  protected readonly opcionais = TIPOS_OPCIONAIS;
  protected readonly passo = 30;
  /** Trocar o filtro volta ao começo da lista. */
  protected readonly limite = linkedSignal({
    source: () => this.ativo(),
    computation: () => this.passo,
  });
  protected readonly ativo = computed(() => (this.naoLidas() ? NAO_LIDAS : (this.tipo() ?? '')));
  /** Só os assuntos que a pessoa recebeu, para não oferecer filtro vazio. */
  protected readonly opcoes = computed((): OpcaoFiltro[] => {
    this.idioma();
    const itens = this.servico.central()?.itens ?? [];
    const quantos = (x: TipoAviso) => itens.filter((n) => n.tipo === x).length;
    return [
      { id: '', rotulo: this.t.translate('alunos.todas') },
      {
        id: NAO_LIDAS,
        rotulo: this.t.translate('notificacoes.nao_lidas'),
        n: this.servico.naoLidas(),
      },
      ...TIPOS_AVISO.filter((x) => quantos(x) || x === this.tipo()).map((x) => ({
        id: x,
        rotulo: this.t.translate<string>(`notificacoes.${x}`),
        n: quantos(x),
      })),
    ];
  });
  protected readonly lista = computed(
    () =>
      this.servico
        .central()
        ?.itens.filter(
          (n) => (!this.tipo() || n.tipo === this.tipo()) && (!this.naoLidas() || !n.lida),
        ) ?? [],
  );
  protected readonly grupos = computed(() => porDia(this.lista().slice(0, this.limite())));

  protected filtrar(id: string): void {
    void this.router.navigate([], {
      queryParams: {
        tipo: id && id !== NAO_LIDAS ? id : null,
        naoLidas: id === NAO_LIDAS ? 1 : null,
      },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
  protected async todasLidas(): Promise<void> {
    await this.servico.marcarTodas().catch((e) => this.avisos.erro(e));
  }
  protected async alternar(tipo: TipoAviso): Promise<void> {
    const antes = this.servico.central()!.desligados;
    const depois = antes.includes(tipo) ? antes.filter((x) => x !== tipo) : [...antes, tipo];
    try {
      await this.servico.desligar(depois);
      this.avisos.sucesso('notificacoes.preferencias_salvas');
    } catch (e) {
      this.avisos.erro(e);
    }
  }
}
