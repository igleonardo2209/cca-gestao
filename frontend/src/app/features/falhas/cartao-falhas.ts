import { Component, computed, effect, inject, resource, untracked } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { mdiAlertOctagonOutline } from '@mdi/js';
import { PreferenciasService } from '../../core/preferencias.service';
import { Estado } from '../../shared/estado';
import { Grafico, PontoGrafico } from '../../shared/grafico';
import { Icone } from '../../shared/icone';
import { NotificacoesService } from '../notificacoes/notificacoes.service';
import { FalhasService } from './falhas.service';
import { NumerosFalhas } from './numeros-falhas';

/** No dashboard do administrador: como estão as falhas do sistema e quantas se resolvem por mês. */
@Component({
  selector: 'cca-cartao-falhas',
  imports: [Estado, Grafico, Icone, MatButtonModule, NumerosFalhas, RouterLink, TranslocoDirective],
  template: `
    <section class="cartao pilha" *transloco="let t">
      <div class="topo">
        <span class="selo"><cca-icone [desenho]="icone" /></span>
        <div class="titulo">
          <h2>{{ t('cartoes.falhas') }}</h2>
          <p class="suave">{{ t('falhas.resumo') }}</p>
        </div>
        <div class="acoes">
          <a mat-stroked-button routerLink="/falhas">{{ t('falhas.ver_todas') }}</a>
        </div>
      </div>
      @if (resumo.hasValue()) {
        <cca-numeros-falhas [resumo]="resumo.value()" />
        <div>
          <h3>{{ t('falhas.por_mes') }}</h3>
          @if (resumo.value().resolvidos) {
            <cca-grafico
              tipo="colunas"
              [titulo]="t('falhas.por_mes')"
              [pontos]="pontos()"
              [rotulo]="t('falhas.mes')"
              [medida]="t('falhas.total_CONCLUIDA')"
            />
          } @else {
            <p class="suave">{{ t('falhas.sem_grafico') }}</p>
          }
        </div>
      } @else if (resumo.error()) {
        <cca-estado tipo="erro"
          ><button mat-stroked-button type="button" (click)="resumo.reload()">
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
    /* O mesmo traço do cartão de solicitações. */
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
export class CartaoFalhas {
  private readonly servico = inject(FalhasService);
  private readonly preferencias = inject(PreferenciasService).atual;
  protected readonly icone = mdiAlertOctagonOutline;
  protected readonly resumo = resource({ loader: () => this.servico.resumo() });
  protected readonly pontos = computed((): PontoGrafico[] => {
    const { idioma } = this.preferencias();
    if (!this.resumo.hasValue()) return [];
    return this.resumo.value().meses.map(({ mes, resolvidos }) => {
      const nome = new Date(`${mes}T00:00:00Z`)
        .toLocaleDateString(idioma, { timeZone: 'UTC', month: 'short', year: '2-digit' })
        .replace('.', '')
        .replace(' de ', '/')
        .replace(' ', '/');
      return {
        nome: nome[0].toUpperCase() + nome.slice(1),
        valor: resolvidos,
        texto: String(resolvidos),
      };
    });
  });

  constructor() {
    // Falha nova chega como aviso: o cartão acompanha sem recarregar a página.
    const { naoLidas } = inject(NotificacoesService);
    effect(() => {
      naoLidas();
      untracked(() => this.resumo.reload());
    });
  }
}
