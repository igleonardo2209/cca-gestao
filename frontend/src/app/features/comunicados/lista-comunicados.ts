import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { mdiAlertOctagon, mdiBullhorn, mdiChevronRight } from '@mdi/js';
import { Etiqueta } from '../../shared/etiqueta';
import { DataLocalPipe } from '../../shared/formatos';
import { Icone } from '../../shared/icone';
import { ComunicadoResumo, paraLer, TOM_PRIORIDADE } from './modelos';

/** Comunicados em blocos clicáveis. Usada na página e no dashboard. */
@Component({
  selector: 'cca-lista-comunicados',
  imports: [DataLocalPipe, Etiqueta, Icone, RouterLink, TranslocoDirective],
  template: `
    <ul class="linhas" [class.quadros]="!resumida()" [class.juntos]="resumida()" *transloco="let t">
      @for (c of comunicados(); track c.id) {
        <li>
          <a [routerLink]="['/comunicados', c.id]" [class.novo]="falta(c)">
            <span class="selo" [class]="c.prioridade">
              <cca-icone
                [desenho]="c.prioridade === 'URGENTE' ? icones.urgente : icones.comunicado"
              />
            </span>
            <span class="texto">
              <strong>{{ c.titulo }}</strong>
              @if (!resumida()) {
                <span class="trecho">{{ c.trecho }}</span>
              }
              <span class="suave"
                >{{ c.publicacao | dataLocal }} · {{ c.por }}
                @if (c.anexos) {
                  · {{ t('calendario.anexos_n', { n: c.anexos }) }}
                }
                @if (!resumida() && c.confirmacoes; as x) {
                  · {{ t('comunicados.leituras_n', { n: x.lidas, total: x.total }) }}
                }
              </span>
              <span class="situacao">
                @if (c.prioridade !== 'NORMAL') {
                  <cca-etiqueta [tom]="tons[c.prioridade]">{{
                    t('comunicados.' + c.prioridade)
                  }}</cca-etiqueta>
                }
                @if (c.agendado) {
                  <cca-etiqueta>{{ t('comunicados.agendado') }}</cca-etiqueta>
                } @else if (falta(c)) {
                  <cca-etiqueta tom="aviso">{{
                    t(c.mudou ? 'comunicados.ler_de_novo' : 'comunicados.nao_lido')
                  }}</cca-etiqueta>
                } @else if (c.lidoEm && !resumida()) {
                  <cca-etiqueta tom="sucesso">{{ t('comunicados.lido') }}</cca-etiqueta>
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
    .selo {
      flex: none;
      display: grid;
      place-items: center;
      width: 40px;
      height: 40px;
      border-radius: 50%;
      background: var(--azul-selo);
    }
    .selo cca-icone {
      color: var(--azul);
    }
    .selo.IMPORTANTE {
      background: var(--laranja-selo);
    }
    .selo.IMPORTANTE cca-icone {
      color: var(--laranja);
    }
    .selo.URGENTE {
      background: var(--vermelho-selo);
    }
    .selo.URGENTE cca-icone {
      color: var(--vermelho);
    }
    .quadros a {
      padding: 14px;
    }
    .novo {
      background: var(--azul-fundo);
    }
    .quadros .novo {
      border-color: var(--azul-selo);
    }
    .quadros .novo:hover {
      border-color: var(--primaria);
    }
    .trecho {
      display: -webkit-box;
      margin: 2px 0;
      overflow: hidden;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
    }
    /* Um quadro só, com uma linha entre os comunicados. */
    .juntos {
      border: 1px solid var(--linha);
      border-radius: 10px;
      overflow: hidden;
    }
    .juntos a {
      margin: 0;
      padding: 12px 14px;
      border-radius: 0;
    }
    .juntos a:focus-visible {
      outline-offset: -3px;
    }
    .situacao:not(:empty) {
      margin-top: 6px;
    }
  `,
})
export class ListaComunicados {
  readonly comunicados = input.required<ComunicadoResumo[]>();
  /** No dashboard: sem o trecho do texto. */
  readonly resumida = input(false);
  protected readonly falta = paraLer;
  protected readonly tons = TOM_PRIORIDADE;
  protected readonly icones = {
    comunicado: mdiBullhorn,
    urgente: mdiAlertOctagon,
    seta: mdiChevronRight,
  };
}
