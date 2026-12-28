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
    <ul class="linhas quadros" *transloco="let t">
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
    .novo {
      border-left: 4px solid var(--primaria);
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
  protected readonly tons = TOM_PRIORIDADE;
  protected readonly icones = {
    comunicado: mdiBullhorn,
    urgente: mdiAlertOctagon,
    seta: mdiChevronRight,
  };
}
