import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { mdiAlertOctagon, mdiBullhorn, mdiChevronRight } from '@mdi/js';
import { Etiqueta } from '../../shared/etiqueta';
import { DataLocalPipe } from '../../shared/formatos';
import { Icone } from '../../shared/icone';
import { ComunicadoResumo, TOM_PRIORIDADE } from './modelos';

/** Comunicados em blocos clicáveis. Usada na página e no dashboard. */
@Component({
  selector: 'cca-lista-comunicados',
  imports: [DataLocalPipe, Etiqueta, Icone, RouterLink, TranslocoDirective],
  template: `
    <ul class="linhas" [class.quadros]="!resumida()" [class.juntos]="resumida()" *transloco="let t">
      @for (c of comunicados(); track c.id) {
        <li>
          <a [routerLink]="['/comunicados', c.id]" [class.novo]="!c.meu && !c.lidoEm">
            <cca-icone
              class="tipo"
              [class.urgente]="c.prioridade === 'URGENTE'"
              [desenho]="c.prioridade === 'URGENTE' ? icones.urgente : icones.comunicado"
            />
            <span class="texto">
              <strong>{{ c.titulo }}</strong>
              @if (resumida()) {
                <span class="suave">{{
                  t('comunicados.publicado_em', { data: c.publicacao | dataLocal })
                }}</span>
              } @else {
                <span class="suave"
                  >{{ c.publicacao | dataLocal }} · {{ c.por }}
                  @if (c.anexos) {
                    · {{ t('calendario.anexos_n', { n: c.anexos }) }}
                  }
                </span>
                <span class="situacao">
                  @if (c.agendado) {
                    <cca-etiqueta>{{ t('comunicados.agendado') }}</cca-etiqueta>
                  } @else if (!c.meu && !c.lidoEm) {
                    <cca-etiqueta tom="aviso">{{ t('comunicados.nao_lido') }}</cca-etiqueta>
                  } @else if (c.lidoEm) {
                    <cca-etiqueta tom="sucesso">{{ t('comunicados.lido') }}</cca-etiqueta>
                  }
                  @if (c.prioridade !== 'NORMAL') {
                    <cca-etiqueta [tom]="tons[c.prioridade]">{{
                      t('comunicados.' + c.prioridade)
                    }}</cca-etiqueta>
                  }
                </span>
              }
            </span>
            <cca-icone [desenho]="icones.seta" />
          </a>
        </li>
      }
    </ul>
  `,
  styles: `
    a {
      align-items: flex-start;
    }
    a > cca-icone {
      margin-top: 2px;
    }
    .quadros .novo {
      border-left: 4px solid var(--primaria);
    }
    /* Um quadro só, com uma linha entre os comunicados. */
    .juntos {
      border: 1px solid var(--linha);
      border-radius: 10px;
      overflow: hidden;
    }
    .juntos a {
      align-items: center;
      margin: 0;
      padding: 12px 14px;
      border-radius: 0;
    }
    .juntos a:focus-visible {
      outline-offset: -3px;
    }
    .juntos .tipo {
      width: 1.75rem;
      height: 1.75rem;
      margin: 0 8px 0 0;
    }
    .tipo {
      color: var(--primaria);
    }
    .tipo.urgente {
      color: var(--erro);
    }
    .situacao:not(:empty) {
      margin-top: 6px;
    }
  `,
})
export class ListaComunicados {
  readonly comunicados = input.required<ComunicadoResumo[]>();
  /** No dashboard: só o título e a data. */
  readonly resumida = input(false);
  protected readonly tons = TOM_PRIORIDADE;
  protected readonly icones = {
    comunicado: mdiBullhorn,
    urgente: mdiAlertOctagon,
    seta: mdiChevronRight,
  };
}
