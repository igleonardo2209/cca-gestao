import { Component, computed, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { mdiAccountGroupOutline, mdiBookOpenPageVariantOutline, mdiPhoneOutline } from '@mdi/js';
import { CartaoPessoa } from '../../shared/cartao-pessoa';
import { Icone } from '../../shared/icone';
import { tomDoIdioma } from '../turmas/tom-idioma';
import { Aluno, telefoneDeContato, TOM_SITUACAO } from './modelos';

/** Um aluno na lista. */
@Component({
  selector: 'cca-cartao-aluno',
  imports: [CartaoPessoa, Icone, TranslocoDirective],
  host: { style: 'display: block; height: 100%' },
  template: `
    @let a = aluno();
    <cca-cartao-pessoa
      *transloco="let t"
      [pessoa]="a"
      dono="alunos"
      [destino]="['/alunos', a.id]"
      [situacao]="t('alunos.' + a.situacao)"
      [tom]="tom[a.situacao]"
      [ativa]="a.situacao === 'ATIVO'"
    >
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
    </cca-cartao-pessoa>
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
  };
  protected readonly turmas = computed(() =>
    this.aluno()
      .turmas.filter((x) => !x.fim)
      .map((x) => x.nome)
      .join(', '),
  );
  protected readonly telefone = computed(() => telefoneDeContato(this.aluno()));
}
