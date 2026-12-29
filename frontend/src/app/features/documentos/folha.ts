import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { mascarar } from '../../shared/formatos';
import { FolhaBoletim } from '../avaliacoes/folha-boletim';
import { NotaPipe } from '../avaliacoes/nota';
import { Documento, LivroCursado, TipoDocumento } from './modelos';
import { Moldura, porExtenso } from './moldura';

export const TITULOS: Record<TipoDocumento, string> = {
  MATRICULA: 'Declaração de matrícula',
  FREQUENCIA: 'Declaração de frequência',
  CONCLUSAO: 'Certificado de conclusão',
  HISTORICO: 'Histórico escolar',
};
const curta = (d: string) => d.split('-').reverse().join('/');
/** Título grande e a linha de baixo. */
const TITULOS_DA_FOLHA: Record<TipoDocumento, [string, string]> = {
  MATRICULA: ['Declaração', 'de matrícula'],
  FREQUENCIA: ['Declaração', 'de frequência'],
  CONCLUSAO: ['Certificate', 'of completion'],
  HISTORICO: ['Histórico', 'escolar'],
};
const EM_INGLES: Record<string, string> = { Inglês: 'English', Espanhol: 'Spanish' };

/**
 * O documento como sai no papel. O texto é oficial: declarações e histórico em português
 * e certificado em inglês, qualquer que seja o idioma da tela. Por isso não passa pela tradução.
 */
@Component({
  selector: 'cca-folha-documento',
  imports: [FolhaBoletim, Moldura, NgTemplateOutlet, NotaPipe],
  template: `
    @let d = documento();
    @let c = d.conteudo;
    @let certificado = c.tipo === 'CONCLUSAO';
    @let titulo = titulosDaFolha[c.tipo];
    <ng-template #nome>
      <p class="nome" [class.manuscrito]="certificado" [class.longo]="d.aluno.nome.length > 40">
        {{ d.aluno.nome }}
      </p>
    </ng-template>
    <cca-moldura
      [documento]="d"
      [titulo]="titulo[0]"
      [complemento]="titulo[1]"
      [faixa]="faixa()"
      [idioma]="certificado ? 'en-US' : 'pt-BR'"
      [deitada]="certificado"
      [decorada]="certificado"
      [apertada]="longo()"
      [registro]="certificado ? registro() : ''"
    >
      @switch (c.tipo) {
        @case ('MATRICULA') {
          <p>Declaramos, para os devidos fins, que</p>
          <ng-container [ngTemplateOutlet]="nome" />
          <p class="texto">
            {{ identificacao() }}, tem matrícula ativa nesta escola, conforme abaixo.
          </p>
          <div class="tabela" role="region" tabindex="0" [attr.aria-label]="titulos[c.tipo]">
            <table>
              <thead>
                <tr>
                  <th scope="col">Curso</th>
                  <th scope="col">Livro</th>
                  <th scope="col">Turma e horário</th>
                  <th scope="col">Desde</th>
                </tr>
              </thead>
              <tbody>
                @for (t of c.turmas; track $index) {
                  <tr>
                    <td>{{ t.idioma }}</td>
                    <td>{{ livro(t) }}</td>
                    <td>
                      {{ t.turma }}<small>{{ t.horarios }}</small>
                    </td>
                    <td class="data">{{ curta(t.desde) }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
        @case ('FREQUENCIA') {
          <p>Declaramos, para os devidos fins, que</p>
          <ng-container [ngTemplateOutlet]="nome" />
          <p class="texto">
            {{ identificacao() }}, teve nesta escola a frequência abaixo, de {{ curta(c.de) }} a
            {{ curta(c.ate) }}.
          </p>
          <div class="tabela" role="region" tabindex="0" [attr.aria-label]="titulos[c.tipo]">
            <table>
              <thead>
                <tr>
                  <th scope="col">Curso</th>
                  <th scope="col" class="n">Presenças</th>
                  <th scope="col" class="n">Faltas</th>
                  <th scope="col" class="n">Justificadas</th>
                  <th scope="col" class="n">Frequência</th>
                </tr>
              </thead>
              <tbody>
                @for (f of c.idiomas; track f.idioma) {
                  <tr>
                    <td>{{ f.idioma }}</td>
                    <td class="n">{{ f.presencas }}</td>
                    <td class="n">{{ f.faltas }}</td>
                    <td class="n">{{ f.justificadas }}</td>
                    <td class="n">{{ porcento(f.percentual) }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <p class="nota">Faltas justificadas não entram no cálculo da frequência.</p>
        }
        @case ('CONCLUSAO') {
          <p>This is to certify that</p>
          <ng-container [ngTemplateOutlet]="nome" />
          <p class="texto">
            has successfully completed the book <strong>{{ c.livro }}</strong>{{
              c.nivel ? ', level ' + c.nivel + ',' : ''
            }}
            of the {{ emIngles[c.idioma] ?? c.idioma }} course at {{ d.escola.nome }}, on
            {{ porExtenso(c.em, 'en-US') }}.
          </p>
        }
        @case ('HISTORICO') {
          <ng-container [ngTemplateOutlet]="nome" />
          <dl class="aluno">
            <div>
              <dt>Código</dt>
              <dd>{{ d.aluno.codigo }}</dd>
            </div>
            <div>
              <dt>Nascimento</dt>
              <dd>{{ curta(d.aluno.nascimento) }}</dd>
            </div>
            @if (d.aluno.cpf) {
              <div>
                <dt>CPF</dt>
                <dd>{{ cpf() }}</dd>
              </div>
            }
          </dl>
          @if (c.livros.length) {
            <div
              class="tabela"
              [class.longa]="longo()"
              role="region"
              tabindex="0"
              [attr.aria-label]="titulos[c.tipo]"
            >
              <table>
                <thead>
                  <tr>
                    <th scope="col">Ano</th>
                    <th scope="col">Curso</th>
                    <th scope="col">Livro</th>
                    <th scope="col" class="n">Média</th>
                    <th scope="col" class="n">Frequência</th>
                    <th scope="col">Resultado</th>
                  </tr>
                </thead>
                <tbody>
                  @for (l of c.livros; track $index) {
                    <tr>
                      <td>{{ l.ano }}</td>
                      <td>{{ l.idioma }}</td>
                      <td>{{ livro(l) }}</td>
                      <td class="n">{{ l.media | nota }}</td>
                      <td class="n">{{ porcento(l.percentual) }}</td>
                      <td>{{ l.resultado === 'APROVADO' ? 'Aprovação' : 'Reprovação' }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          } @else {
            <p>Ainda não há livro concluído registrado.</p>
          }
          @if (c.emCurso.length) {
            <p>
              Em andamento:
              @for (l of c.emCurso; track $index) {
                {{ l.idioma }}, {{ livro(l) }}{{ $last ? '.' : ';' }}
              }
            </p>
          }
          @if (anos().length === 1) {
            <p>Acompanha o boletim de {{ anos()[0].ano }}, na próxima folha.</p>
          } @else if (anos().length) {
            <p>
              Acompanham os boletins de {{ anos()[0].ano }} a {{ anos().at(-1)!.ano }}, uma folha
              por ano letivo.
            </p>
          }
          @if (semBoletim(); as livros) {
            <p class="nota">Sem boletim no sistema: {{ livros }}.</p>
          }
        }
      }
    </cca-moldura>
    @for (a of anos(); track a.ano) {
      <cca-folha-boletim [boletins]="a.boletins" [anexo]="d.data" />
    }
  `,
  styleUrl: './folha.scss',
})
export class FolhaDocumento {
  readonly documento = input.required<Documento>();
  protected readonly titulos = TITULOS;
  protected readonly titulosDaFolha = TITULOS_DA_FOLHA;
  protected readonly emIngles = EM_INGLES;
  protected readonly curta = curta;
  protected readonly porExtenso = porExtenso;
  protected readonly cpf = computed(() => mascarar('cpf', this.documento().aluno.cpf));
  protected readonly identificacao = computed(() => {
    const { codigo, nascimento, cpf } = this.documento().aluno;
    return [`código ${codigo}`, `nascimento em ${curta(nascimento)}`, cpf && `CPF ${this.cpf()}`]
      .filter(Boolean)
      .join(', ');
  });
  protected readonly registro = computed(() => {
    const { codigo, nascimento, cpf } = this.documento().aluno;
    const nasceu = `born ${porExtenso(nascimento, 'en-US')}`;
    return [`ID ${codigo}`, nasceu, cpf && `CPF ${this.cpf()}`].filter(Boolean).join(' · ');
  });
  /** O livro, no certificado; nos outros, os cursos do aluno. */
  protected readonly faixa = computed(() => {
    const c = this.documento().conteudo;
    if (c.tipo === 'CONCLUSAO') return c.livro;
    const cursos =
      c.tipo === 'MATRICULA'
        ? c.turmas
        : c.tipo === 'FREQUENCIA'
          ? c.idiomas
          : [...c.livros, ...c.emCurso];
    return [...new Set(cursos.map((x) => x.idioma))].join(' e ');
  });
  protected readonly longo = computed(() => {
    const c = this.documento().conteudo;
    return c.tipo === 'HISTORICO' && c.livros.length > 8;
  });
  /** Os boletins do histórico: uma folha por ano letivo, com todos os livros do ano. */
  protected readonly anos = computed(() => {
    const c = this.documento().conteudo;
    const boletins = c.tipo === 'HISTORICO' ? c.boletins : [];
    return [...new Set(boletins.map((b) => b.ano))]
      .sort((x, y) => x - y)
      .map((ano) => ({ ano, boletins: boletins.filter((b) => b.ano === ano) }));
  });
  protected readonly semBoletim = computed(() => {
    const c = this.documento().conteudo;
    if (c.tipo !== 'HISTORICO') return '';
    return c.livros
      .filter((l) => l.semBoletim)
      .map((l) => `${l.livro} (${l.ano})`)
      .join(', ');
  });
  protected readonly livro = (l: LivroCursado) => (l.nivel ? `${l.livro} (${l.nivel})` : l.livro);
  protected readonly porcento = (v: number | null) => (v === null ? '–' : `${Math.round(v)}%`);
}
