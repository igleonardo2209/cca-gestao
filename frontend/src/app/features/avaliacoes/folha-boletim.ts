import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { DataLocalPipe, hojeIso } from '../../shared/formatos';
import { paginaSemMargem } from '../../shared/pagina-sem-margem';
import { TOM_RESULTADO } from '../ano-letivo/modelos';
import { PercentualPipe } from '../frequencia/percentual';
import { ICONES } from './icones-boletim';
import { Boletim, TOM_LIVRO } from './modelos';
import { NotaPipe } from './nota';
import { ObservacoesBoletim } from './observacoes-boletim';

/**
 * O boletim como sai no papel, no modelo aprovado pela escola (D51). Vale para qualquer livro.
 * As medidas são as do modelo, de 1536 de largura, e acompanham a largura da folha.
 * No histórico a folha é em pé e traz todos os livros de um ano letivo.
 */
@Component({
  selector: 'cca-folha-boletim',
  imports: [
    DataLocalPipe,
    NgTemplateOutlet,
    NotaPipe,
    ObservacoesBoletim,
    PercentualPipe,
    TranslocoDirective,
  ],
  templateUrl: './folha-boletim.html',
  styleUrl: './folha-boletim.scss',
  host: { '[class.anexo]': '!!anexo()' },
})
export class FolhaBoletim {
  /** Um só na tela do boletim; no histórico, os do mesmo ano. */
  readonly boletins = input.required<Boletim[]>();
  /** Dentro do histórico: a data dele. O texto é oficial, em português em qualquer tela. */
  readonly anexo = input('');

  protected readonly icones = ICONES;
  protected readonly idioma = computed(() => (this.anexo() ? 'pt-BR' : undefined));
  protected readonly emitido = computed(() => this.anexo() || hojeIso());
  protected readonly primeiro = computed(() => this.boletins()[0]);
  protected readonly livros = computed(() =>
    this.boletins().map((b) => ({
      b,
      provas: b.provas.map((p) => ({ texto: p.replace('-', ' – '), varias: p.includes('-') })),
      dados: this.anexo() ? this.doLivro(b) : [...this.doAluno(b), ...this.doLivro(b)],
      presenca: (['presencas', 'faltas', 'justificadas'] as const).map(
        (x) => [x, b.frequencia[x]] as const,
      ),
      situacao: b.resultado
        ? { texto: 'fechamento.' + b.resultado, tom: TOM_RESULTADO[b.resultado] }
        : { texto: 'notas.' + b.situacao, tom: TOM_LIVRO[b.situacao] },
    })),
  );
  protected readonly topo = computed(() => (this.anexo() ? this.doAluno(this.primeiro()) : []));
  protected readonly observacoes = computed(() => Math.min(this.primeiro().observacoes.length, 8));
  /** Livros com médias diferentes no mesmo ano: cada uma leva o nome do livro. */
  protected readonly medias = computed(() => {
    const todos = this.boletins();
    return todos.every((b) => b.mediaMinima === todos[0].mediaMinima)
      ? [{ livro: '', media: todos[0].mediaMinima }]
      : todos.map((b) => ({ livro: b.livro, media: b.mediaMinima }));
  });
  protected readonly temOpcional = computed(() =>
    this.boletins().some((b) => b.resultados.some((r) => r.situacao === 'DISPENSADA')),
  );
  protected readonly temEscola = computed(() => {
    const { cabecalho, rodape, linhas } = this.primeiro().escola;
    return !!(cabecalho || rodape || linhas.length);
  });
  /**
   * Em pé, na medida do modelo, a folha tem 1086 de largura por 1530 de altura. Com folga, as
   * linhas da tabela crescem; se os livros do ano passam da altura, tudo encolhe por igual.
   */
  protected readonly medida = computed(() => {
    const { cabecalho, rodape, linhas: dados } = this.primeiro().escola;
    const escola = [cabecalho, ...dados.map((l) => l.valor), rodape].join(' · ');
    const fileiras = this.boletins().reduce((n, b) => n + b.criterios.length + 1, 0);
    const alturaEm = (escala: number) => {
      const linhas = (texto: string, porLinha: number) =>
        Math.ceil(texto.length / (porLinha * escala));
      let altura = 510 + (this.temEscola() ? 20 * (1 + linhas(escola, 100)) : 0);
      for (const b of this.boletins()) {
        altura += 375 + (b.observacoes.length ? 45 : 0);
        for (const o of b.observacoes) altura += 14 + 25 * linhas(o.texto + o.por, 90);
      }
      return altura;
    };
    const ESPACO = 1500;
    // Encolher também faz caber mais texto por linha: para no primeiro tamanho que cabe.
    let escala = 1;
    while (alturaEm(escala) + 45 * fileiras > ESPACO * escala) escala += 0.02;
    const folga = (ESPACO * escala - alturaEm(escala)) / fileiras;
    return { linha: Math.max(45, Math.min(100, folga)), escala };
  });

  constructor() {
    paginaSemMargem(() => !this.anexo());
  }

  private doAluno(b: Boletim) {
    return [
      { item: 'aluno', icone: ICONES.aluno, valor: b.aluno.nome },
      { item: 'codigo', icone: ICONES.codigo, valor: b.aluno.codigo },
    ];
  }
  private doLivro(b: Boletim) {
    return [
      { item: 'idioma', icone: ICONES.idioma, valor: b.idioma },
      { item: 'livro', icone: ICONES.livro, valor: b.livro + (b.nivel ? ` (${b.nivel})` : '') },
      { item: 'turma', icone: ICONES.turma, valor: b.turma },
    ];
  }
}
