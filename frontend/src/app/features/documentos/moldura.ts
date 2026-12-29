import { Component, computed, input } from '@angular/core';
import { ambiente } from '../../config/ambiente';
import { paginaSemMargem } from '../../shared/pagina-sem-margem';
import { Adornos } from './adornos';
import { Canto } from './canto';
import { Documento } from './modelos';
import { Selo } from './selo';

const TEXTOS = {
  'pt-BR': { direcao: 'Direção', numero: 'Nº', previa: 'Prévia, sem número' },
  'en-US': { direcao: 'Director', numero: 'No.', previa: 'Preview, not numbered' },
};
export type IdiomaFolha = keyof typeof TEXTOS;
export const porExtenso = (d: string, idioma: IdiomaFolha) =>
  new Date(`${d}T12:00:00`).toLocaleDateString(idioma, { dateStyle: 'long' });

/**
 * A folha de todos os documentos, no modelo impresso da escola: cantos azul e vermelho,
 * logo no centro, título grande e faixa. O miolo de cada documento entra por dentro.
 * As medidas acompanham a largura da folha, então a prévia tem as proporções do papel.
 */
@Component({
  selector: 'cca-moldura',
  imports: [Adornos, Canto, Selo],
  host: { '[class.deitada]': 'deitada()', '[class.decorada]': 'decorada()' },
  template: `
    @let d = documento();
    <article class="folha" [lang]="idioma()" [class.compacto]="compacto()">
      @if (decorada()) {
        <cca-adornos />
      }
      <cca-canto class="canto cima" />
      <cca-canto class="canto baixo" />
      <div class="miolo">
        <div class="bloco">
          <img
            class="logo"
            [src]="d.escola.logo ?? 'marca/logo-papel.webp'"
            [alt]="d.escola.nome"
          />
          <h2>
            <span class="titulo">{{ titulo() }}</span>&ngsp;<span class="sub">{{
              complemento()
            }}</span>
          </h2>
          <p class="faixa">
            <span>{{ faixa() }}</span>
          </p>
        </div>
        <div class="bloco"><ng-content /></div>
        <div class="bloco">
          <div class="fim">
            <div class="assinatura">
              <strong>{{ d.assinatura.nome || textos().direcao }}</strong>
              @if (d.assinatura.nome && d.assinatura.cargo) {
                <span lang="pt-BR">{{ d.assinatura.cargo }}</span>
              }
              <span>{{ d.escola.nome }}</span>
            </div>
            @if (decorada()) {
              <cca-selo class="medalha" />
            }
            <div class="registro">
              <span>{{ d.cidade ? d.cidade + ', ' : '' }}{{ data() }}</span>
              <span>{{ d.numero ? textos().numero + ' ' + d.numero : textos().previa }}</span>
              @if (registro()) {
                <span>{{ registro() }}</span>
              }
            </div>
          </div>
          <p class="escola" lang="pt-BR">
            @if (demonstracao) {
              <strong class="demo">Demonstração com dados fictícios. Sem validade.</strong>
            }
            {{ escola() }}
          </p>
        </div>
      </div>
    </article>
  `,
  styleUrl: './moldura.scss',
})
export class Moldura {
  readonly documento = input.required<Documento>();
  readonly titulo = input.required<string>();
  readonly complemento = input.required<string>();
  readonly faixa = input.required<string>();
  readonly idioma = input<IdiomaFolha>('pt-BR');
  readonly deitada = input(false);
  /** Moldura trançada, águia ao fundo e selo. Só o certificado. */
  readonly decorada = input(false);
  /** O miolo é grande: o topo dá lugar a ele. */
  readonly apertada = input(false);
  /** Linha a mais junto do número. */
  readonly registro = input('');

  protected readonly demonstracao = ambiente.demonstracao;
  protected readonly textos = computed(() => TEXTOS[this.idioma()]);
  protected readonly data = computed(() => porExtenso(this.documento().data, this.idioma()));
  /** Só o que a escola marcou em Configurações > Documentos. O responsável já está na assinatura. */
  protected readonly escola = computed(() => {
    const { cabecalho, rodape, linhas } = this.documento().escola;
    const dados = linhas
      .filter((l) => l.item !== 'responsavel')
      .map((l) => (l.item === 'cnpj' ? `CNPJ ${l.valor}` : l.valor));
    return [cabecalho, ...dados, rodape].filter(Boolean).join(' · ');
  });
  /** Nome ou textos longos: aperta o topo para caber em uma folha. */
  protected readonly compacto = computed(
    () => this.apertada() || this.documento().aluno.nome.length > 40 || this.escola().length > 250,
  );

  constructor() {
    paginaSemMargem(() => this.deitada());
  }
}
