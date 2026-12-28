import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import {
  mdiAccountGroupOutline,
  mdiBookOpenPageVariantOutline,
  mdiChevronRight,
  mdiPhoneOutline,
} from '@mdi/js';
import { Avatar } from '../../shared/avatar';
import { Etiqueta } from '../../shared/etiqueta';
import { Icone } from '../../shared/icone';
import { tomDoIdioma } from '../turmas/tom-idioma';
import { Aluno, telefoneDeContato, TOM_SITUACAO } from './modelos';

/** Um aluno na lista. O cartão inteiro abre a ficha. */
@Component({
  selector: 'cca-cartao-aluno',
  imports: [Avatar, Etiqueta, Icone, RouterLink, TranslocoDirective],
  template: `
    @let a = aluno();
    <article *transloco="let t" [class.parado]="a.situacao !== 'ATIVO'">
      <header>
        <cca-avatar [nome]="a.nome" dono="alunos" [id]="a.id" [foto]="a.foto" [lado]="56" />
        <div class="nome">
          <div class="titulo" role="heading" aria-level="2">
            <a [routerLink]="['/alunos', a.id]">{{ a.nome }}</a>
          </div>
          <p>
            <span class="suave">{{ a.codigo }}</span>
            <cca-etiqueta [tom]="tom[a.situacao]">{{ t('alunos.' + a.situacao) }}</cca-etiqueta>
          </p>
        </div>
        <cca-icone class="seta" [desenho]="icones.seta" />
      </header>
      <ul>
        @for (p of a.percursos; track p.idioma) {
          <li>
            <cca-icone [desenho]="icones.livro" />
            <span
              >{{ livros().get(p.livroId) }}
              <span class="tom-idioma pilula" [class]="tomDoIdioma(p.idioma)">{{
                p.idioma
              }}</span></span
            >
          </li>
        } @empty {
          <li class="suave"><cca-icone [desenho]="icones.livro" />{{ t('alunos.sem_idiomas') }}</li>
        }
        <li [class.suave]="!turmas()">
          <cca-icone [desenho]="icones.turma" />
          <span
            ><span class="so-leitor">{{ t('modulos.turmas') }}: </span
            >{{ turmas() || t('alunos.sem_turma') }}</span
          >
        </li>
        @if (telefone(); as n) {
          <li>
            <cca-icone [desenho]="icones.telefone" />
            <span
              ><span class="so-leitor">{{ t('pessoas.telefone') }}: </span>{{ n }}</span
            >
          </li>
        }
      </ul>
    </article>
  `,
  styles: `
    :host {
      display: block;
      height: 100%;
    }
    article {
      box-sizing: border-box;
      position: relative;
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
      border-color: var(--azul);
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
      background: var(--azul-fundo);
    }
    .parado header {
      background: var(--fundo);
    }
    .parado cca-avatar {
      filter: grayscale(1);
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
      display: flex;
      flex-wrap: wrap;
      gap: 4px 10px;
      align-items: center;
      margin: 4px 0 0;
      font-size: 0.875rem;
    }
    .seta {
      flex: none;
      color: var(--azul);
    }
    ul {
      display: grid;
      gap: 10px;
      margin: 0;
      padding: 16px;
      list-style: none;
    }
    li {
      display: flex;
      gap: 12px;
    }
    li > cca-icone {
      flex: none;
      margin-top: 1px;
      color: var(--suave);
    }
  `,
})
export class CartaoAluno {
  readonly aluno = input.required<Aluno>();
  /** Nome de cada livro. */
  readonly livros = input.required<Map<number, string>>();
  protected readonly tom = TOM_SITUACAO;
  protected readonly tomDoIdioma = tomDoIdioma;
  protected readonly icones = {
    livro: mdiBookOpenPageVariantOutline,
    turma: mdiAccountGroupOutline,
    telefone: mdiPhoneOutline,
    seta: mdiChevronRight,
  };
  protected readonly turmas = computed(() =>
    this.aluno()
      .turmas.filter((x) => !x.fim)
      .map((x) => x.nome)
      .join(', '),
  );
  protected readonly telefone = computed(() => telefoneDeContato(this.aluno()));
}
