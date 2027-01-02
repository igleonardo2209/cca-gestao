import { Component, computed, input } from '@angular/core';
import { ambiente } from '../../config/ambiente';
import { paginaSemMargem } from '../../shared/pagina-sem-margem';
import { ArteCertificado } from './arte-certificado';
import { Certificado, Documento, linguaDoCertificado, nomeDoNivel } from './modelos';

const EM_INGLES: Record<string, string> = { Inglês: 'English' };
const TEXTOS = {
  en: {
    folha: 'Certificate',
    titulo: ['Certificate', 'of achievement'],
    certifica: 'This is to certify that',
    concluiu: 'has successfully completed the',
    total: 'with a total of',
    horas: 'instructional hours,',
    requisitos: 'having fulfilled all the requirements established by',
    data: 'Date',
    direcao: 'School director',
    numero: 'No.',
    previa: 'Preview, not numbered',
  },
  es: {
    folha: 'Certificado',
    titulo: ['Certificado', 'de aprovechamiento'],
    certifica: 'Certificamos que',
    concluiu: 'ha completado con éxito el',
    total: 'con un total de',
    horas: 'horas lectivas,',
    requisitos: 'y ha cumplido todos los requisitos establecidos por',
    data: 'Fecha',
    direcao: 'Dirección de la escuela',
    numero: 'N.º',
    previa: 'Vista previa, sin número',
  },
};
/** Diminui a letra para o texto caber na largura, em unidades da folha (1536 de largura). */
const caber = (texto: string, letra: number, largura: number, menor: number) =>
  Math.max(menor, Math.min(letra, largura / (0.72 * Math.max(1, texto.length))));

/**
 * O certificado, no modelo que a escola enviou em 31/12/2026 (D132). O texto é oficial, no idioma do
 * curso, qualquer que seja o da tela. As medidas acompanham a largura da folha: a prévia tem as
 * proporções do papel, e no celular ela rola para o lado em vez de encolher até não dar para ler.
 */
@Component({
  selector: 'cca-certificado',
  imports: [ArteCertificado],
  template: `
    @let d = documento();
    @let c = conteudo();
    @let x = textos();
    <div class="rolagem" role="region" tabindex="0" [attr.aria-label]="x.folha">
      <article class="papel" [lang]="lingua()">
        <cca-arte-certificado />
        <div class="corpo">
          <img class="logo" [src]="logo().endereco" [alt]="logo().nome" />
          <h2>
            <span class="titulo">{{ x.titulo[0] }}</span>&ngsp;<span class="sub">{{
              x.titulo[1]
            }}</span>
          </h2>
          <p class="curso">{{ nomeDoCurso() }}</p>
          <div class="faixa">
            <p>
              @if (nivel(); as n) {
                <span class="nivel">{{ n }}</span>&ngsp;
              }
              <span [style.--l]="letraLivro()">{{ livro() }}</span>
            </p>
          </div>
          <p>{{ x.certifica }}</p>
          <p class="nome" [style.--l]="letraNome()">{{ nome() }}</p>
          <p class="texto">
            {{ x.concluiu }} <strong>{{ curso() }}</strong>,
            @if (c.horas) {
              <br />{{ x.total }} <span class="horas">{{ c.horas }}</span> {{ x.horas }}
            }
            <br />{{ x.requisitos }} <strong>CCA Idiomas.</strong>
          </p>
        </div>
        <div class="fim">
          <p>
            <span class="linha">{{ data() }}</span>
            {{ x.data }}
          </p>
          <p>
            <span class="linha"></span>
            {{ x.direcao }}
          </p>
        </div>
        <p class="numero">
          <span>{{ d.numero ? x.numero + ' ' + d.numero : x.previa }}</span>
          @if (demonstracao) {
            <strong lang="pt-BR">Demonstração com dados fictícios. Sem validade.</strong>
          }
        </p>
      </article>
    </div>
  `,
  styleUrl: './certificado.scss',
})
export class FolhaCertificado {
  readonly documento = input.required<Documento>();
  protected readonly demonstracao = ambiente.demonstracao;
  protected readonly conteudo = computed(() => this.documento().conteudo as Certificado);
  /** Os emitidos no modelo antigo não guardavam o nome aqui. */
  protected readonly nome = computed(() => this.conteudo().aluno ?? this.documento().aluno.nome);
  protected readonly lingua = computed(() => linguaDoCertificado(this.conteudo().idioma));
  protected readonly textos = computed(() => TEXTOS[this.lingua()]);
  /** Só a do espanhol diz "Language School", e vale mesmo que a escola troque a logo geral. */
  protected readonly logo = computed(() => {
    const { logo, nome } = this.documento().escola;
    return this.lingua() === 'es'
      ? { endereco: 'marca/logo-papel-es.webp', nome: 'CCA Language School' }
      : { endereco: logo ?? 'marca/logo-papel.webp', nome };
  });
  protected readonly nomeDoCurso = computed(() => {
    const { idioma } = this.conteudo();
    return this.lingua() === 'es' ? 'Curso de Español' : `${EM_INGLES[idioma] ?? idioma} Course`;
  });
  protected readonly nivel = computed(() => {
    const { nivel, nivelNome, idioma } = this.conteudo();
    const nome = nivelNome === undefined ? nomeDoNivel(nivel, idioma) : nivelNome;
    if (!nome) return null;
    return this.lingua() === 'es' ? `Nivel ${nome}` : `${nome} Level`;
  });
  protected readonly livro = computed(() => {
    const { nivel, livro } = this.conteudo();
    return nivel ? `${nivel} (${livro})` : livro;
  });
  /** Livro sem nível no cadastro: o curso leva o nome dele. */
  protected readonly curso = computed(() => {
    const { nivel, livro } = this.conteudo();
    const nivelDoCurso = [this.nivel(), nivel].filter(Boolean).join(' - ') || livro;
    const nome = this.nomeDoCurso();
    return this.lingua() === 'es' ? `${nome}, ${nivelDoCurso}` : `${nivelDoCurso} ${nome}`;
  });
  protected readonly data = computed(() => this.conteudo().em.split('-').reverse().join('/'));
  protected readonly letraNome = computed(() => caber(this.nome(), 42, 1090, 22));
  protected readonly letraLivro = computed(() => caber(this.livro(), 41, 660, 20));

  constructor() {
    paginaSemMargem(() => true);
  }
}
