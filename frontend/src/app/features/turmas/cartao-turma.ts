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
import { TurmaResumo } from './modelos';

/** As mesmas cores dos gráficos: inglês em azul, espanhol em vermelho. */
const TONS: Record<string, string> = { Inglês: 'azul', Espanhol: 'vermelho' };

/** Uma turma na lista. O cartão inteiro abre a turma. */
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
          <h2>
            <a [routerLink]="['/turmas', x.id]">{{ x.nome }}</a>
          </h2>
          <p class="suave">{{ x.codigo }} · {{ x.idioma }}</p>
        </div>
        <cca-icone class="seta" [desenho]="icones.seta" />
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
      </ul>
      <footer>
        <div class="linha">
          <span>{{ t('turmas.alunos_de', { n: x.alunoIds.length, total: x.capacidade }) }}</span>
          @if (x.situacao === 'ENCERRADA') {
            <cca-etiqueta>{{ t('turmas.encerrada') }}</cca-etiqueta>
          } @else if (x.lotacao !== 'LIVRE') {
            <cca-etiqueta [tom]="x.lotacao === 'LOTADA' ? 'erro' : 'aviso'">{{
              t('turmas.' + x.lotacao)
            }}</cca-etiqueta>
          } @else {
            <span class="suave">{{ t('turmas.vagas') }}: {{ x.vagas }}</span>
          }
        </div>
        <span class="trilho" aria-hidden="true"><i [style.width.%]="ocupacao()"></i></span>
      </footer>
    </article>
  `,
  styles: `
    :host {
      --tom: var(--roxo);
      --tom-fundo: var(--roxo-fundo);
      --tom-selo: var(--roxo-selo);
      display: block;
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
    article:hover {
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
    h2 {
      margin: 0;
      font-size: 1.125rem;
      overflow-wrap: anywhere;
    }
    h2 a {
      color: var(--texto);
      text-decoration: none;
      outline: none;
    }
    /* O link cobre o cartão. */
    h2 a::after {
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
    footer {
      padding: 0 16px 16px;
    }
    .linha {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 12px;
      align-items: center;
      justify-content: space-between;
      min-height: 28px;
      margin-bottom: 8px;
      font-weight: 600;
    }
    .linha .suave {
      font-weight: 400;
    }
    .trilho {
      display: block;
      overflow: hidden;
      height: 8px;
      border-radius: 4px;
      background: var(--linha);
    }
    .trilho i {
      display: block;
      height: 100%;
      border-radius: 4px;
      background: var(--tom);
    }
  `,
})
export class CartaoTurma {
  readonly turma = input.required<TurmaResumo>();
  protected readonly icones = {
    turma: mdiAccountGroupOutline,
    livro: mdiBookOpenPageVariantOutline,
    professor: mdiHumanMaleBoard,
    horario: mdiClockOutline,
    seta: mdiChevronRight,
  };
  protected readonly tom = computed(() => TONS[this.turma().idioma] ?? '');
  protected readonly ocupacao = computed(() =>
    Math.min(100, (this.turma().alunoIds.length / this.turma().capacidade) * 100),
  );
}
