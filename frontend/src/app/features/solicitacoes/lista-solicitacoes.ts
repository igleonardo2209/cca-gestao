import { Component, inject, input, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import {
  mdiBookOpenPageVariant,
  mdiChevronRight,
  mdiFileDocumentOutline,
  mdiHelpCircleOutline,
  mdiPackageVariantClosed,
} from '@mdi/js';
import { AvisosService } from '../../core/avisos.service';
import { PreferenciasService } from '../../core/preferencias.service';
import { Etiqueta } from '../../shared/etiqueta';
import { DataLocalPipe, hojeIso } from '../../shared/formatos';
import { Icone } from '../../shared/icone';
import { QuandoPipe } from '../../shared/quando';
import { emAberto, rotuloDe, SituacaoSolicitacao, Solicitacao, TipoSolicitacao } from './modelos';
import { SolicitacoesService } from './solicitacoes.service';
import { TituloSolicitacaoPipe } from './titulo-solicitacao';

export const ICONE_TIPO: Record<TipoSolicitacao, string> = {
  PROVA: mdiFileDocumentOutline,
  PAGINAS: mdiBookOpenPageVariant,
  MATERIAL: mdiPackageVariantClosed,
  OUTRO: mdiHelpCircleOutline,
};
export const TOM_SITUACAO: Record<SituacaoSolicitacao, 'neutro' | 'sucesso' | 'aviso' | 'erro'> = {
  ABERTA: 'aviso',
  ANDAMENTO: 'neutro',
  CONCLUIDA: 'sucesso',
  RECUSADA: 'erro',
  CANCELADA: 'neutro',
};

/** Uma linha por solicitação. A linha inteira abre o pedido. */
@Component({
  selector: 'cca-lista-solicitacoes',
  imports: [
    DataLocalPipe,
    Etiqueta,
    Icone,
    MatButtonModule,
    QuandoPipe,
    RouterLink,
    TituloSolicitacaoPipe,
    TranslocoDirective,
  ],
  template: `
    <ul class="linhas" *transloco="let t">
      @for (s of itens(); track s.id) {
        <li>
          <a [routerLink]="['/solicitacoes', s.id]" [class.urgente]="s.urgente && aberta(s)">
            <span class="selo"><cca-icone [desenho]="icones[s.tipo]" /></span>
            <span class="texto">
              <strong>{{ s | tituloSolicitacao }}</strong>
              <span class="suave">
                {{ s.minha ? t('solicitacoes.para_' + s.setor) : s.por }}
                @if (s.copias) {
                  · {{ t('solicitacoes.n_copias', { n: s.copias }) }}
                }
                @if (s.turma) {
                  · {{ s.turma }}
                }
                · {{ s.em | quando }}
              </span>
              @if (s.prazo && aberta(s)) {
                <span [class]="s.prazo < hoje ? 'erro' : 'suave'">
                  {{
                    t(s.prazo < hoje ? 'solicitacoes.atrasada' : 'solicitacoes.ate', {
                      data: s.prazo | dataLocal,
                    })
                  }}
                </span>
              }
            </span>
            <span class="lado">
              @if (s.urgente && aberta(s)) {
                <cca-etiqueta tom="erro">{{ t('solicitacoes.urgente') }}</cca-etiqueta>
              }
              <cca-etiqueta [tom]="tons[s.situacao]">{{
                t('solicitacoes.' + rotulo(s))
              }}</cca-etiqueta>
            </span>
            <cca-icone [desenho]="seta" />
          </a>
          @if (s.podeFinalizar) {
            <button
              mat-flat-button
              type="button"
              [disabled]="ocupado()"
              [attr.aria-label]="t('solicitacoes.finalizar') + ': ' + (s | tituloSolicitacao)"
              (click)="finalizar(s)"
            >
              {{ t('solicitacoes.finalizar') }}
            </button>
          }
        </li>
      }
    </ul>
  `,
  styles: `
    li {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 20px;
      align-items: center;
    }
    li > a {
      flex: 1 1 300px;
      min-width: 0;
    }
    .selo {
      flex: none;
      display: grid;
      place-items: center;
      width: 40px;
      height: 40px;
      border-radius: 50%;
      background: var(--azul-selo);
    }
    .linhas .selo cca-icone {
      color: var(--azul);
    }
    .urgente .selo {
      background: var(--vermelho-selo);
    }
    .linhas .urgente .selo cca-icone {
      color: var(--vermelho);
    }
    .texto > span {
      display: block;
      font-size: 0.9375rem;
    }
    .lado {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      justify-content: flex-end;
    }
    @media (max-width: 767px) {
      .linhas a {
        flex-wrap: wrap;
      }
      .texto {
        flex-basis: calc(100% - 92px);
      }
      .lado {
        order: 1;
        flex-basis: 100%;
        justify-content: flex-start;
        padding-left: 52px;
      }
      li > button {
        margin: 0 0 12px 52px;
      }
    }
  `,
})
export class ListaSolicitacoes {
  // Relê a lista quando o idioma muda.
  protected readonly preferencias = inject(PreferenciasService).atual;
  private readonly servico = inject(SolicitacoesService);
  private readonly avisos = inject(AvisosService);
  readonly itens = input.required<Solicitacao[]>();
  /** Uma delas foi finalizada: quem mostra a lista a busca de novo. */
  readonly mudou = output();
  protected readonly ocupado = signal(false);
  protected readonly rotulo = rotuloDe;
  protected readonly icones = ICONE_TIPO;
  protected readonly tons = TOM_SITUACAO;
  protected readonly seta = mdiChevronRight;
  protected readonly hoje = hojeIso();
  protected async finalizar(s: Solicitacao): Promise<void> {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    try {
      await this.servico.finalizar(s.id);
      this.avisos.sucesso('solicitacoes.feito_FINALIZADA');
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupado.set(false);
      this.mudou.emit();
    }
  }
  protected aberta = (s: Solicitacao): boolean => emAberto(s.situacao);
}
