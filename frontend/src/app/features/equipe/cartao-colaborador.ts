import { Component, computed, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import {
  mdiAccountGroupOutline,
  mdiBriefcaseOutline,
  mdiEmailOutline,
  mdiPhoneOutline,
  mdiTranslate,
} from '@mdi/js';
import { CartaoPessoa } from '../../shared/cartao-pessoa';
import { MascaraPipe } from '../../shared/formatos';
import { Icone } from '../../shared/icone';
import { BotaoTurma } from '../turmas/botao-turma';
import { tomDoIdioma } from '../turmas/tom-idioma';
import { Colaborador } from './modelos';

/** Professor ou funcionário na lista. */
@Component({
  selector: 'cca-cartao-colaborador',
  imports: [BotaoTurma, CartaoPessoa, Icone, MascaraPipe, TranslocoDirective],
  host: { style: 'display: block; height: 100%' },
  template: `
    @let c = colaborador();
    <cca-cartao-pessoa
      *transloco="let t"
      [pessoa]="c"
      dono="equipe"
      [destino]="['/' + c.tipo, c.id]"
      [situacao]="t(c.ativo ? 'equipe.ativo' : 'equipe.inativo')"
      [tom]="c.ativo ? 'sucesso' : 'neutro'"
      [ativa]="c.ativo"
    >
      @if (c.tipo === 'professores') {
        <li>
          <cca-icone [desenho]="icones.idiomas" />
          <span class="idiomas"
            ><span class="so-leitor">{{ t('equipe.idiomas') }}: </span>
            @for (i of c.idiomas; track i) {
              <span class="tom-idioma pilula" [class]="tomDoIdioma(i)">{{ i }}</span>
            }
          </span>
        </li>
        <li [class.suave]="!turmas().length">
          <cca-icone [desenho]="icones.turmas" />
          <span class="turmas"
            ><span class="so-leitor">{{ t('modulos.turmas') }}: </span>
            @for (x of turmas(); track x.id) {
              <cca-botao-turma [turma]="x" />
            } @empty {
              {{ t('equipe.sem_turmas') }}
            }
          </span>
        </li>
      } @else {
        <li>
          <cca-icone [desenho]="icones.cargo" />
          <span
            ><span class="so-leitor">{{ t('equipe.cargo') }}: </span>{{ t('cargos.' + c.cargo) }}
            @if (c.setor) {
              <span class="suave">· {{ c.setor }}</span>
            }
          </span>
        </li>
      }
      @if (c.telefone) {
        <li>
          <cca-icone [desenho]="icones.telefone" />
          <span
            ><span class="so-leitor">{{ t('pessoas.telefone') }}: </span
            >{{ c.telefone | mascara: 'telefone' }}</span
          >
        </li>
      }
      @if (c.email) {
        <li>
          <cca-icone [desenho]="icones.email" />
          <span
            ><span class="so-leitor">{{ t('pessoas.email') }}: </span>{{ c.email }}</span
          >
        </li>
      }
    </cca-cartao-pessoa>
  `,
  styles: `
    .idiomas,
    .turmas {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 6px;
    }
    .idiomas .pilula {
      margin: 0;
    }
  `,
})
export class CartaoColaborador {
  readonly colaborador = input.required<Colaborador>();
  protected readonly tomDoIdioma = tomDoIdioma;
  protected readonly icones = {
    idiomas: mdiTranslate,
    turmas: mdiAccountGroupOutline,
    cargo: mdiBriefcaseOutline,
    telefone: mdiPhoneOutline,
    email: mdiEmailOutline,
  };
  /** Quem substitui mais de uma vez na mesma turma aparece uma vez só. */
  protected readonly turmas = computed(() => [
    ...new Map(this.colaborador().turmas.map((x) => [x.id, x])).values(),
  ]);
}
