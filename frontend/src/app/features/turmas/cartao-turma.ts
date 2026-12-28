import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import {
  mdiAccountGroupOutline,
  mdiBookOpenPageVariantOutline,
  mdiChevronRight,
  mdiClockOutline,
  mdiHumanMaleBoard,
} from '@mdi/js';
import { Etiqueta } from '../../shared/etiqueta';
import { HorariosPipe } from '../../shared/horarios';
import { Icone } from '../../shared/icone';
import { DadosDoCartao, TurmaResumo } from './modelos';

/** As mesmas cores dos gráficos: inglês em azul, espanhol em vermelho. */
const TONS: Record<string, string> = { Inglês: 'azul', Espanhol: 'vermelho' };

/** Uma turma na lista. O cartão inteiro é o link; o rodapé é de cada tela. */
@Component({
  selector: 'cca-cartao-turma',
  imports: [Etiqueta, HorariosPipe, Icone, RouterLink, TranslocoDirective],
  host: { '[class]': 'tom()' },
  template: `
    @let x = turma();
    <article *transloco="let t">
      <header>
        <span class="simbolo" aria-hidden="true">
          @if (x.emoji) {
            {{ x.emoji }}
          } @else {
            <cca-icone [desenho]="icones.turma" />
          }
        </span>
        <div class="nome">
          <div class="titulo" role="heading" [attr.aria-level]="nivelTitulo()">
            @if (destino(); as d) {
              <a [routerLink]="d">{{ x.nome }}</a>
            } @else {
              {{ x.nome }}
            }
          </div>
          <p class="suave">{{ x.codigo }} · {{ x.idioma }}</p>
        </div>
        @if (destino()) {
          <cca-icone class="seta" [desenho]="icones.seta" />
        }
      </header>
      <ul>
        <li>
          <cca-icone [desenho]="icones.livro" />
          <span
            ><span class="so-leitor">{{ t('livros.nome') }}: </span>{{ x.livro }}
            @if (x.nivel) {
              <span class="nivel">{{ x.nivel }}</span>
            }
          </span>
        </li>
        <li>
          <cca-icone [desenho]="icones.professor" />
          <span
            ><span class="so-leitor">{{ t('turmas.professor') }}: </span>{{ x.professor }}
            @if (x.substituto) {
              <small class="suave">{{ t('turmas.hoje_com', { nome: x.substituto.nome }) }}</small>
            }
          </span>
        </li>
        <li>
          <cca-icone [desenho]="icones.horario" />
          <span
            ><span class="so-leitor">{{ t('turmas.horario') }}: </span
            >{{ x.horarios | horarios }}</span
          >
        </li>
        @if (ocupacao(); as o) {
          <li>
            <cca-icone [desenho]="icones.turma" />
            <span class="linha">
              {{ t('turmas.alunos_de', { n: o.alunoIds.length, total: o.capacidade }) }}
              @if (o.situacao === 'ENCERRADA') {
                <cca-etiqueta>{{ t('turmas.encerrada') }}</cca-etiqueta>
              } @else if (o.lotacao !== 'LIVRE') {
                <cca-etiqueta [tom]="o.lotacao === 'LOTADA' ? 'erro' : 'aviso'">{{
                  t('turmas.' + o.lotacao)
                }}</cca-etiqueta>
              }
            </span>
          </li>
        }
      </ul>
      <ng-content />
    </article>
  `,
  styles: `
    :host {
      --tom: var(--roxo);
      --tom-fundo: var(--roxo-fundo);
      --tom-selo: var(--roxo-selo);
      display: block;
      height: 100%;
    }
    :host(.azul) {
      --tom: var(--azul);
      --tom-fundo: var(--azul-fundo);
      --tom-selo: var(--azul-selo);
    }
    :host(.vermelho) {
      --tom: var(--vermelho);
      --tom-fundo: var(--vermelho-fundo);
      --tom-selo: var(--vermelho-selo);
    }
    article {
      box-sizing: border-box;
      position: relative;
      display: flex;
      flex-direction: column;
      height: 100%;
      overflow: hidden;
      border: 1px solid var(--linha);
      border-radius: 14px;
      background: var(--superficie);
      box-shadow: var(--sombra);
      transition:
        border-color 0.15s,
        box-shadow 0.15s;
    }
    article:has(a):hover {
      border-color: var(--tom);
      box-shadow: 0 6px 18px light-dark(#0a10301f, #0006);
    }
    article:focus-within:has(:focus-visible) {
      outline: 2px solid var(--primaria);
      outline-offset: 2px;
    }
    header {
      display: flex;
      gap: 14px;
      align-items: center;
      padding: 16px;
      background: var(--tom-fundo);
    }
    .simbolo {
      display: grid;
      place-items: center;
      flex: none;
      width: 52px;
      height: 52px;
      border-radius: 12px;
      background: var(--tom-selo);
      color: var(--tom);
      font-size: 1.75rem;
      line-height: 1;
    }
    .nome {
      flex: 1;
      min-width: 0;
    }
    .titulo {
      font-size: 1.125rem;
      font-weight: 700;
      line-height: 1.3;
      overflow-wrap: anywhere;
    }
    .titulo a {
      color: var(--texto);
      text-decoration: none;
      outline: none;
    }
    /* O link cobre o cartão. */
    .titulo a::after {
      content: '';
      position: absolute;
      inset: 0;
    }
    header p {
      margin: 2px 0 0;
      font-size: 0.875rem;
    }
    .seta {
      flex: none;
      color: var(--tom);
    }
    ul {
      display: grid;
      gap: 10px;
      flex: 1;
      align-content: start;
      margin: 0;
      padding: 16px;
      list-style: none;
    }
    li {
      display: flex;
      gap: 12px;
    }
    li cca-icone {
      flex: none;
      margin-top: 1px;
      color: var(--suave);
    }
    small {
      display: block;
    }
    .nivel {
      margin-left: 4px;
      padding: 1px 8px;
      border-radius: 6px;
      background: var(--tom-fundo);
      color: var(--tom);
      font-size: 0.8125rem;
      font-weight: 600;
      white-space: nowrap;
    }
    .linha {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 12px;
      align-items: center;
      margin: 0;
    }
  `,
})
export class CartaoTurma {
  readonly turma = input.required<DadosDoCartao>();
  /** Para onde o cartão leva. Sem destino, ele só informa. */
  readonly destino = input<(string | number)[] | null>(null);
  readonly ocupacao =
    input<Pick<TurmaResumo, 'alunoIds' | 'capacidade' | 'situacao' | 'lotacao'>>();
  /** Nível do título, para seguir a ordem da página. */
  readonly nivelTitulo = input(2);
  protected readonly icones = {
    turma: mdiAccountGroupOutline,
    livro: mdiBookOpenPageVariantOutline,
    professor: mdiHumanMaleBoard,
    horario: mdiClockOutline,
    seta: mdiChevronRight,
  };
  protected readonly tom = computed(() => TONS[this.turma().idioma] ?? '');
}
