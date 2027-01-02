import { Component, computed, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { Recorte, VerMais } from '../../shared/ver-mais';
import { SeloTurma } from '../planejamento/selo-turma';
import { PedidoDeLivro } from './modelos';

const A_VISTA = 3;

/** Uma turma perto do fim do livro: quanto já fez, qual é o próximo e quem falta pedir. */
@Component({
  selector: 'cca-turma-no-fim',
  imports: [MatButtonModule, RouterLink, SeloTurma, TranslocoDirective, VerMais],
  template: `
    <ng-container *transloco="let t">
      @let p = pedidos()[0];
      <div class="turma">
        <cca-selo-turma [emoji]="p.emoji" [nome]="p.turma" />
        <div class="nome">
          <h3>{{ p.turma }}</h3>
          <p class="suave">{{ p.livroAtual }}</p>
        </div>
        @if (p.percentual !== null) {
          <strong class="feito" aria-hidden="true">{{ inteiro(p.percentual) }}%</strong>
          <span class="so-leitor">{{
            t('proximo_livro.fez', { n: inteiro(p.percentual), livro: p.livroAtual })
          }}</span>
        }
      </div>
      @if (p.percentual !== null) {
        <span class="trilho" aria-hidden="true"><i [style.width.%]="p.percentual"></i></span>
      }
      <p class="livro">
        <span class="suave">{{
          t(p.livro === p.livroAtual ? 'proximo_livro.falta_atual' : 'proximo_livro.livro')
        }}</span>
        <strong>{{ p.livro || t('proximo_livro.escolher') }}</strong>
      </p>
      <ul #lista>
        @for (a of recorte.visiveis(); track a.alunoId) {
          <li>
            <a [routerLink]="['/alunos', a.alunoId]">
              <span>{{ a.aluno }}</span>
            </a>
            <button
              mat-stroked-button
              type="button"
              [attr.aria-label]="t('proximo_livro.solicitar') + ': ' + a.aluno"
              (click)="pedir.emit(a)"
            >
              {{ t('proximo_livro.solicitar_curto') }}
            </button>
          </li>
        }
      </ul>
      <cca-ver-mais
        rotulo="proximo_livro.mais_alunos"
        [de]="recorte"
        [titulo]="p.turma"
        [alvo]="lista"
      />
    </ng-container>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 12px;
      min-width: 0;
      padding: 16px;
      border: 1px solid var(--linha);
      border-radius: 14px;
      overflow-wrap: anywhere;
    }
    h3,
    p {
      margin: 0;
    }
    h3 {
      font-size: 1rem;
    }
    .turma {
      display: flex;
      gap: 12px;
      align-items: center;
    }
    .nome {
      flex: 1;
      min-width: 0;
    }
    .feito {
      color: var(--primaria);
      font-size: 1.5rem;
    }
    .trilho {
      overflow: hidden;
      height: 8px;
      border-radius: 4px;
      background: var(--linha);
    }
    .trilho i {
      display: block;
      height: 100%;
      border-radius: 4px;
      background: var(--primaria);
    }
    .livro {
      display: grid;
      gap: 2px;
      padding: 10px 12px;
      border-radius: 10px;
      background: var(--realce);
    }
    .livro strong {
      font-size: 1.0625rem;
    }
    ul {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li {
      display: flex;
      gap: 8px;
      align-items: center;
      justify-content: space-between;
      padding: 6px 0;
      border-top: 1px solid var(--linha);
    }
    li:first-child {
      border-top: 0;
    }
    li a {
      display: flex;
      flex: 1;
      align-items: center;
      min-width: 0;
      min-height: 44px;
      color: var(--texto);
      font-weight: 600;
      text-decoration: none;
    }
    li a:hover span {
      text-decoration: underline;
    }
    li button {
      flex: none;
    }
    cca-ver-mais {
      align-self: center;
      margin-top: auto;
    }
  `,
})
export class TurmaNoFim {
  /** Os alunos de uma turma que precisam do mesmo livro. */
  readonly pedidos = input.required<PedidoDeLivro[]>();
  readonly pedir = output<PedidoDeLivro>();
  protected readonly inteiro = Math.floor;
  protected readonly recorte = new Recorte(
    computed(() => this.pedidos()),
    () => A_VISTA,
  );
}
