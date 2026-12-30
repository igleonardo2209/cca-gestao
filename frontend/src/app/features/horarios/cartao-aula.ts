import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { TurmaResumo } from '../turmas/modelos';
import { Aula } from './organizar';

/** Uma aula: turma, horário e professor, sempre por inteiro. Leva à turma. */
@Component({
  selector: 'cca-cartao-aula',
  imports: [RouterLink, TranslocoDirective],
  template: `
    <a *transloco="let t" [routerLink]="['/turmas', aula().item.id]" [class.outro]="outroIdioma()">
      <strong>
        @if (aula().item.emoji; as emoji) {
          <span aria-hidden="true">{{ emoji }} </span>
        }
        {{ aula().item.nome }}</strong
      >
      <span class="numero">{{ aula().inicio }}–{{ aula().fim }}</span>
      @if (comProfessor()) {
        <span>{{ aula().item.substituto?.nome ?? aula().item.professor }}</span>
      }
      @if (comLivro()) {
        <span class="suave">{{ aula().item.livro }}</span>
      }
      @if (aula().item.substituto; as s) {
        <em
          >{{ t('horarios.substituindo') }}
          @if (!comProfessor()) {
            : {{ s.nome }}
          }
        </em>
      }
    </a>
  `,
  styles: `
    a {
      display: grid;
      align-content: start;
      height: 100%;
      box-sizing: border-box;
      padding: 8px 10px;
      border-left: 4px solid var(--primaria);
      border-radius: 6px;
      background: var(--realce);
      color: var(--texto);
      font-size: 0.8125rem;
      line-height: 1.4;
      text-decoration: none;
      overflow-wrap: anywhere;
    }
    a:hover {
      outline: 2px solid var(--primaria);
    }
    .outro {
      border-color: var(--marca);
      background: var(--vermelho-fundo);
    }
    strong {
      font-size: 0.875rem;
    }
    em {
      color: var(--aviso);
      font-style: normal;
      font-weight: 600;
    }
  `,
})
export class CartaoAula {
  readonly aula = input.required<Aula<TurmaResumo>>();
  readonly outroIdioma = input(false);
  readonly comProfessor = input(true);
  readonly comLivro = input(false);
}
