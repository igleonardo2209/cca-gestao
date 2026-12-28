import { Component, computed, input } from '@angular/core';
import { ambiente } from '../../config/ambiente';
import { mascarar } from '../../shared/formatos';
import { NotaPipe } from '../avaliacoes/nota';
import { PapelTopo } from '../configuracoes/papel-timbrado';
import { Certificado } from './certificado';
import { Documento, LivroCursado, TipoDocumento } from './modelos';

export const TITULOS: Record<TipoDocumento, string> = {
  MATRICULA: 'Declaração de matrícula',
  FREQUENCIA: 'Declaração de frequência',
  CONCLUSAO: 'Certificado de conclusão',
  HISTORICO: 'Histórico escolar',
};
const curta = (d: string) => d.split('-').reverse().join('/');
const longa = (d: string) =>
  new Date(`${d}T12:00:00`).toLocaleDateString('pt-BR', { dateStyle: 'long' });

/**
 * O documento como sai no papel. O texto é oficial e fica sempre em português,
 * qualquer que seja o idioma da tela; por isso não passa pela tradução.
 */
@Component({
  selector: 'cca-folha-documento',
  imports: [Certificado, NotaPipe, PapelTopo],
  template: `
    @let d = documento();
    @let c = d.conteudo;
    @if (c.tipo === 'CONCLUSAO') {
      <cca-certificado [documento]="d" />
    } @else {
      <article class="cartao folha" lang="pt-BR">
        <cca-papel-topo [papel]="d.escola" idioma="pt-BR">
          <p class="numero">{{ d.numero ? 'Nº ' + d.numero : 'Prévia, sem número' }}</p>
        </cca-papel-topo>
        @if (demonstracao) {
          <p class="aviso">Demonstração com dados fictícios. Sem validade.</p>
        }
        <h2>{{ titulos[c.tipo] }}</h2>

        @switch (c.tipo) {
          @case ('MATRICULA') {
            <p>
              Declaramos, para os devidos fins, que <strong>{{ d.aluno.nome }}</strong>,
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
            <p>
              Declaramos, para os devidos fins, que <strong>{{ d.aluno.nome }}</strong>,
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
          @case ('HISTORICO') {
            <dl class="aluno">
              <div>
                <dt>Aluno</dt>
                <dd>
                  <strong>{{ d.aluno.nome }}</strong>
                </dd>
              </div>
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
              <div class="tabela" role="region" tabindex="0" [attr.aria-label]="titulos[c.tipo]">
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
          }
        }

        <footer>
          <p>{{ d.cidade ? d.cidade + ', ' : '' }}{{ longa(d.data) }}.</p>
          <div class="assinatura">
            <span>{{ d.assinatura.nome || 'Direção' }}</span>
            @if (d.assinatura.nome && d.assinatura.cargo) {
              <span>{{ d.assinatura.cargo }}</span>
            }
            <span>{{ d.escola.nome }}</span>
          </div>
          @if (d.escola.rodape) {
            <p class="nota rodape">{{ d.escola.rodape }}</p>
          }
        </footer>
      </article>
    }
  `,
  styleUrl: './folha.scss',
})
export class FolhaDocumento {
  readonly documento = input.required<Documento>();
  protected readonly titulos = TITULOS;
  protected readonly demonstracao = ambiente.demonstracao;
  protected readonly curta = curta;
  protected readonly longa = longa;
  protected readonly cpf = computed(() => mascarar('cpf', this.documento().aluno.cpf));
  protected readonly identificacao = computed(() => {
    const { codigo, nascimento, cpf } = this.documento().aluno;
    return [`código ${codigo}`, `nascimento em ${curta(nascimento)}`, cpf && `CPF ${this.cpf()}`]
      .filter(Boolean)
      .join(', ');
  });
  protected readonly livro = (l: LivroCursado) => (l.nivel ? `${l.livro} (${l.nivel})` : l.livro);
  protected readonly porcento = (v: number | null) => (v === null ? '–' : `${Math.round(v)}%`);
}
