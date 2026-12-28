import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgTemplateOutlet } from '@angular/common';
import { TranslocoDirective } from '@jsverse/transloco';
import { mdiPaperclip } from '@mdi/js';
import { Etiqueta } from '../../shared/etiqueta';
import { DataLocalPipe } from '../../shared/formatos';
import { Icone } from '../../shared/icone';
import { ICONE_TIPO } from './aparencia';
import { Evento, semAula } from './modelos';

/** Um evento como bloco clicável. O de toda a escola tem fundo cheio; o de turma, contorno tracejado. */
@Component({
  selector: 'cca-bloco-evento',
  imports: [DataLocalPipe, Etiqueta, Icone, NgTemplateOutlet, RouterLink, TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
      @if (evento().id; as id) {
        <a
          [class]="classe()"
          [routerLink]="['/calendario/evento', id]"
          [queryParamsHandling]="'preserve'"
          ><ng-container [ngTemplateOutlet]="dentro"
        /></a>
      } @else {
        <div [class]="classe()"><ng-container [ngTemplateOutlet]="dentro" /></div>
      }
      <ng-template #dentro>
        @let e = evento();
        <cca-icone [desenho]="icone()" />
        <span class="texto">
          <strong>{{ e.id ? e.titulo : t('calendario.' + e.tipo) + ' ' + e.titulo }}</strong>
          <span class="suave">
            @if (comData() || e.fim !== e.inicio) {
              {{ e.inicio | dataLocal }}
              @if (e.fim !== e.inicio) {
                – {{ e.fim | dataLocal }}
              }
              ·
            }
            @if (e.horaInicio) {
              {{ e.horaInicio }}–{{ e.horaFim }}
            } @else {
              {{ t('calendario.dia_inteiro') }}
            }
          </span>
          @if (e.geral) {
            <span class="suave">{{ t('calendario.geral') }}</span>
          } @else {
            <span class="suave">
              @for (x of e.turmas; track x.id) {
                <span aria-hidden="true">{{ x.emoji }}</span> {{ x.nome }}{{ $last ? '' : ', ' }}
              }
            </span>
          }
          @if (suspende() || e.anexos.length) {
            <span class="situacao">
              @if (suspende()) {
                <cca-etiqueta tom="erro">{{ t('calendario.sem_aula') }}</cca-etiqueta>
              }
              @if (e.anexos.length) {
                <span class="suave clipe"
                  ><cca-icone [desenho]="clipe" />{{
                    t('calendario.anexos_n', { n: e.anexos.length })
                  }}</span
                >
              }
            </span>
          }
        </span>
      </ng-template>
    </ng-container>
  `,
  styles: `
    :host {
      display: block;
      container-type: inline-size;
    }
    .bloco {
      display: flex;
      gap: 12px;
      align-items: flex-start;
      box-sizing: border-box;
      padding: 12px;
      border: 1px solid transparent;
      border-left: 4px solid var(--primaria);
      border-radius: 12px;
      background: var(--realce);
      color: var(--texto);
      text-decoration: none;
    }
    .turma {
      border: 1px dashed var(--contorno);
      border-left: 4px dashed var(--primaria);
      background: var(--superficie);
    }
    .suspende {
      border-left-color: var(--erro);
    }
    a.bloco:hover {
      border-color: var(--primaria);
    }
    .bloco > cca-icone {
      color: var(--primaria);
    }
    .suspende > cca-icone {
      color: var(--erro);
    }
    /* Nas colunas estreitas da semana, o ícone sobe e sobra largura para as palavras. */
    @container (max-width: 200px) {
      .bloco {
        flex-direction: column;
        gap: 6px;
        padding: 10px 8px;
        font-size: 0.9375rem;
        hyphens: auto;
      }
    }
    .texto {
      display: grid;
      gap: 2px;
      min-width: 0;
      max-width: 100%;
      overflow-wrap: break-word;
    }
    .clipe {
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    .clipe cca-icone {
      width: 1.125rem;
      height: 1.125rem;
    }
  `,
})
export class BlocoEvento {
  readonly evento = input.required<Evento>();
  /** Fora do calendário, o bloco mostra também o dia. */
  readonly comData = input(false);
  protected readonly clipe = mdiPaperclip;
  protected readonly suspende = computed(() => semAula(this.evento().tipo));
  protected readonly icone = computed(() => ICONE_TIPO[this.evento().tipo]);
  protected readonly classe = computed(
    () => `bloco${this.evento().geral ? '' : ' turma'}${this.suspende() ? ' suspende' : ''}`,
  );
}
