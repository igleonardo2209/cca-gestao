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

/**
 * O boletim como sai no papel, no modelo aprovado pela escola (D51). Vale para qualquer livro.
 * As medidas são as do modelo, de 1536 de largura, e acompanham a largura da folha.
 */
@Component({
  selector: 'cca-folha-boletim',
  imports: [DataLocalPipe, NgTemplateOutlet, NotaPipe, PercentualPipe, TranslocoDirective],
  templateUrl: './folha-boletim.html',
  styleUrl: './folha-boletim.scss',
  host: { '[class.anexo]': '!!anexo()' },
})
export class FolhaBoletim {
  readonly boletim = input.required<Boletim>();
  /** Dentro do histórico: a data dele. O texto é oficial, em português em qualquer tela. */
  readonly anexo = input('');

  protected readonly icones = ICONES;
  protected readonly idioma = computed(() => (this.anexo() ? 'pt-BR' : undefined));
  protected readonly emitido = computed(() => this.anexo() || hojeIso());
  protected readonly provas = computed(() =>
    this.boletim().provas.map((p) => ({ texto: p.replace('-', ' – '), varias: p.includes('-') })),
  );
  protected readonly dados = computed(() => {
    const b = this.boletim();
    return [
      { item: 'aluno', valor: b.aluno.nome },
      { item: 'codigo', valor: b.aluno.codigo },
      { item: 'idioma', valor: b.idioma },
      { item: 'livro', valor: b.livro + (b.nivel ? ` (${b.nivel})` : '') },
      { item: 'turma', valor: b.turma },
    ] as const;
  });
  protected readonly presenca = computed(() => {
    const { presencas, faltas, justificadas } = this.boletim().frequencia;
    return Object.entries({ presencas, faltas, justificadas });
  });
  protected readonly situacao = computed(() => {
    const { resultado, situacao } = this.boletim();
    return resultado
      ? { texto: 'fechamento.' + resultado, tom: TOM_RESULTADO[resultado] }
      : { texto: 'notas.' + situacao, tom: TOM_LIVRO[situacao] };
  });
  protected readonly observacoes = computed(() => Math.min(this.boletim().observacoes.length, 8));
  protected readonly temOpcional = computed(() =>
    this.boletim().resultados.some((r) => r.situacao === 'DISPENSADA'),
  );
  protected readonly temEscola = computed(() => {
    const { cabecalho, rodape, linhas } = this.boletim().escola;
    return !!(cabecalho || rodape || linhas.length);
  });

  constructor() {
    paginaSemMargem(
      () => true,
      () => (this.anexo() ? 'boletim' : ''),
    );
  }
}
