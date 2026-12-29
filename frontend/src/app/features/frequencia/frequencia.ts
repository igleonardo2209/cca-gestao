import { Component, computed, inject, input, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { SessaoService } from '../../core/sessao.service';
import { AlternarVisao, lerVisao } from '../../shared/alternar-visao';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { dataValida } from '../../shared/formatos';
import { Celula, Coluna, Tabela } from '../../shared/tabela';
import { CartaoTurma } from '../turmas/cartao-turma';
import { MedidaCartao } from '../turmas/medida-cartao';
import { FrequenciaService } from './frequencia.service';
import { ListaCorrecoes } from './lista-correcoes';
import { FrequenciaAluno, FrequenciaTurma, Totais } from './modelos';
import { PercentualPipe } from './percentual';

const CONTAGENS = (['presencas', 'faltas', 'justificadas'] as const).map((id) => ({
  id,
  rotulo: `frequencia.${id}`,
  valor: (x: Totais) => x[id],
  numerica: true,
}));

@Component({
  imports: [
    AlternarVisao,
    CabecalhoPagina,
    CartaoTurma,
    Celula,
    Estado,
    Etiqueta,
    ListaCorrecoes,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MedidaCartao,
    PercentualPipe,
    RouterLink,
    Tabela,
    TranslocoDirective,
  ],
  templateUrl: './frequencia.html',
})
export class PainelDeFrequencia {
  private readonly servico = inject(FrequenciaService);
  readonly visao = input<string>();
  protected readonly vista = computed(() => lerVisao(this.visao()));
  protected readonly podeAprovar = inject(SessaoService).pode('chamada:aprovar');
  protected readonly de = signal('');
  protected readonly ate = signal('');
  protected readonly turma = signal(0);
  protected readonly soAlerta = signal(false);
  protected readonly periodoInvertido = computed(
    () => !!this.de() && !!this.ate() && this.de() > this.ate(),
  );

  protected readonly pagina = resource({
    params: () => (this.periodoInvertido() ? undefined : { de: this.de(), ate: this.ate() }),
    loader: ({ params }) => this.servico.painel(params.de, params.ate),
  });
  protected readonly correcoes = resource({
    loader: () => (this.podeAprovar ? this.servico.correcoes() : Promise.resolve([])),
  });
  protected readonly dados = computed(() =>
    this.pagina.hasValue() ? this.pagina.value() : undefined,
  );
  protected readonly alunos = computed(
    () =>
      this.dados()?.alunos.filter(
        (a) => (!this.turma() || a.turmaId === this.turma()) && (!this.soAlerta() || a.alerta),
      ) ?? [],
  );

  protected readonly colunasTurma: Coluna<FrequenciaTurma>[] = [
    { id: 'nome', rotulo: 'turmas.turma', valor: (x) => x.nome },
    { id: 'professor', rotulo: 'turmas.professor', valor: (x) => x.professor, secundaria: true },
    { id: 'aulas', rotulo: 'frequencia.aulas_dadas', valor: (x) => x.aulas, numerica: true },
    {
      id: 'percentual',
      rotulo: 'frequencia.percentual',
      valor: (x) => x.percentual ?? -1,
      numerica: true,
    },
    { id: 'emAlerta', rotulo: 'frequencia.em_alerta', valor: (x) => x.emAlerta, numerica: true },
    { id: 'acao', rotulo: 'livros.acoes' },
  ];
  protected readonly colunasAluno: Coluna<FrequenciaAluno>[] = [
    { id: 'nome', rotulo: 'horarios.aluno', valor: (x) => x.nome },
    { id: 'turma', rotulo: 'turmas.turma', valor: (x) => x.turma },
    ...CONTAGENS,
    {
      id: 'percentual',
      rotulo: 'frequencia.percentual',
      valor: (x) => x.percentual ?? -1,
      numerica: true,
    },
  ];
  protected readonly termos = (x: FrequenciaAluno) => `${x.codigo} ${x.idioma}`;

  protected data(e: Event, alvo: 'de' | 'ate'): void {
    const v = (e.target as HTMLInputElement).value;
    if (!v || dataValida(v)) this[alvo].set(v);
  }
  protected atualizar(): void {
    this.correcoes.reload();
    this.pagina.reload();
  }
}
