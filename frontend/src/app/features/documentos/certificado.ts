import { Component, computed, DestroyRef, inject, input } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { ambiente } from '../../config/ambiente';
import { mascarar } from '../../shared/formatos';
import { Conteudo, Documento } from './modelos';

const IDIOMAS: Record<string, string> = { Inglês: 'English', Espanhol: 'Spanish' };
const porExtenso = (d: string) =>
  new Date(`${d}T12:00:00`).toLocaleDateString('en-US', { dateStyle: 'long' });

/**
 * Certificado no modelo que a escola já entrega: papel deitado, cantos azul e vermelho, em inglês.
 * As medidas acompanham a largura da folha, então a prévia tem as proporções do papel.
 */
@Component({
  selector: 'cca-certificado',
  template: `
    @let d = documento();
    @let c = conteudo();
    <article class="folha" lang="en" [class.compacto]="compacto()">
      <span class="canto cima" aria-hidden="true"></span>
      <span class="canto baixo" aria-hidden="true"></span>
      <div class="miolo">
        <img class="logo" [src]="d.escola.logo ?? 'marca/logo-papel.webp'" [alt]="d.escola.nome" />
        <h2>
          <span class="titulo">Certificate</span>
          <span class="sub">of completion</span>
        </h2>
        <p class="faixa">
          <span>{{ c.livro }}</span>
        </p>
        <p>This is to certify that</p>
        <p class="nome">{{ d.aluno.nome }}</p>
        <p class="texto">
          has successfully completed the book <strong>{{ c.livro }}</strong>{{
            c.nivel ? ', level ' + c.nivel + ',' : ''
          }}
          of the {{ idioma() }} course at {{ d.escola.nome }}, on {{ porExtenso(c.em) }}.
        </p>
        <div class="fim">
          <div class="assinatura">
            <strong>{{ d.assinatura.nome || 'Director' }}</strong>
            @if (d.assinatura.nome && d.assinatura.cargo) {
              <span lang="pt-BR">{{ d.assinatura.cargo }}</span>
            }
            <span>{{ d.escola.nome }}</span>
          </div>
          <div class="registro">
            <span>{{ d.cidade ? d.cidade + ', ' : '' }}{{ porExtenso(d.data) }}</span>
            <span>{{ d.numero ? 'No. ' + d.numero : 'Preview, not numbered' }}</span>
            <span>{{ aluno() }}</span>
          </div>
        </div>
        <p class="escola" lang="pt-BR">
          @if (demonstracao) {
            <strong class="demo">Demonstração com dados fictícios. Sem validade.</strong>
          }
          {{ escola() }}
        </p>
      </div>
    </article>
  `,
  styleUrl: './certificado.scss',
})
export class Certificado {
  readonly documento = input.required<Documento>();
  protected readonly demonstracao = ambiente.demonstracao;
  protected readonly porExtenso = porExtenso;
  protected readonly conteudo = computed(
    () => this.documento().conteudo as Extract<Conteudo, { tipo: 'CONCLUSAO' }>,
  );
  protected readonly idioma = computed(
    () => IDIOMAS[this.conteudo().idioma] ?? this.conteudo().idioma,
  );
  protected readonly aluno = computed(() => {
    const { codigo, nascimento, cpf } = this.documento().aluno;
    return [`ID ${codigo}`, `born ${porExtenso(nascimento)}`, cpf && `CPF ${mascarar('cpf', cpf)}`]
      .filter(Boolean)
      .join(' · ');
  });
  /** Só o que a escola marcou em Configurações > Documentos. O responsável já está na assinatura. */
  protected readonly escola = computed(() => {
    const { cabecalho, rodape, linhas } = this.documento().escola;
    const dados = linhas
      .filter((l) => l.item !== 'responsavel')
      .map((l) => (l.item === 'cnpj' ? `CNPJ ${l.valor}` : l.valor));
    return [cabecalho, ...dados, rodape].filter(Boolean).join(' · ');
  });

  /** Nome ou textos longos: aperta o topo para caber sempre em uma folha. */
  protected readonly compacto = computed(
    () => this.documento().aluno.nome.length > 40 || this.escola().length > 250,
  );

  constructor() {
    // Folha deitada e sem margem, para os cantos chegarem à borda. Só vale enquanto o certificado está aberto.
    const doc = inject(DOCUMENT);
    const estilo = doc.createElement('style');
    estilo.textContent = '@page { size: A4 landscape; margin: 0; }';
    doc.head.append(estilo);
    inject(DestroyRef).onDestroy(() => estilo.remove());
  }
}
