import { Component, computed, inject, input, linkedSignal, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import {
  mdiAccountStar,
  mdiBookOpenPageVariant,
  mdiBookshelf,
  mdiFileDocumentMultipleOutline,
  mdiCalendarMonth,
  mdiClipboardCheckOutline,
  mdiClipboardTextOutline,
  mdiCommentTextMultipleOutline,
  mdiFormatListChecks,
  mdiNotebookOutline,
  mdiPackageVariant,
  mdiTableLarge,
} from '@mdi/js';
import { TranslocoDirective } from '@jsverse/transloco';
import { SessaoService } from '../../core/sessao.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Estado } from '../../shared/estado';
import { dataValida, hojeIso } from '../../shared/formatos';
import { Icone } from '../../shared/icone';
import { DatasMarcadas } from './datas-marcadas';
import { FolhaImpressa } from './folha-impressa';
import { emPe } from './folhas';
import {
  datas,
  EventoFolha,
  FolhaDeAula,
  FOLHAS_DE_AULA,
  iso,
  limitesDo,
  Pedido,
  Periodo,
  PERIODOS,
  tematicas,
  TipoFolha,
  TIPOS_FOLHA,
} from './folhas/base';
import { semProva } from './folhas/notas';
import { GeradorService } from './gerador.service';
import { ListasDoGerador } from './listas-do-gerador';
import { LivroDoGerador, PainelGerador } from './modelos';
import { PaginasDoLivro, PdfRecebido, TipoEnviado } from './paginas-do-livro';
import {
  diasDaTurma,
  diasDosEventos,
  horarioDaTurma,
  Parte,
  PARTES,
  pausas,
  periodoAtual,
  traduzirEventos,
} from './preencher';

const ICONES: Record<TipoFolha, string> = {
  p: mdiFormatListChecks,
  tc: mdiCommentTextMultipleOutline,
  d: mdiNotebookOutline,
  n: mdiTableLarge,
  ng: mdiClipboardTextOutline,
  t: mdiAccountStar,
  au: mdiBookOpenPageVariant,
  m: mdiPackageVariant,
  lv: mdiClipboardCheckOutline,
  cal: mdiCalendarMonth,
};
const IDIOMA = { en: 'Inglês', es: 'Espanhol' } as const;
const [ANO_MINIMO, ANO_MAXIMO] = [2025, 2040];

/** Documentos do dia a dia da escola: escolher, conferir a prévia e imprimir. */
@Component({
  imports: [
    CabecalhoPagina,
    DatasMarcadas,
    Estado,
    FolhaImpressa,
    Icone,
    ListasDoGerador,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    PaginasDoLivro,
    TranslocoDirective,
  ],
  templateUrl: './gerador.html',
  styleUrl: './gerador.scss',
})
export class PaginaGerador {
  private readonly servico = inject(GeradorService);
  protected readonly edita = inject(SessaoService).pode('gerador:editar');
  protected readonly tipos = [
    ...TIPOS_FOLHA.map((id) => ({ id, icone: ICONES[id] })),
    { id: 'livro' as const, icone: mdiBookshelf },
    { id: 'provas' as const, icone: mdiFileDocumentMultipleOutline },
  ];
  /** Vem no endereço quando se chega pelo perfil de um livro. */
  readonly livro = input<string>();
  /** A lacuna da prova, como "1-2", ou "todas" para escolher na tela. */
  readonly prova = input<string>();
  /** "gabaritos" abre as respostas no lugar da prova. */
  readonly parte = input<string>();
  /** Páginas já escolhidas, como "1, 3, 5-8". */
  readonly paginas = input<string>();
  protected readonly livroDoEndereco = computed(() => Number(this.livro()) || null);
  /** O livro e as provas saem de um PDF enviado, e não dos nossos modelos de folha. */
  protected readonly enviado = linkedSignal<TipoEnviado | null>(() =>
    this.livroDoEndereco() === null ? null : this.prova() ? 'provas' : 'livro',
  );
  protected readonly idiomas = ['en', 'es'] as const;
  protected readonly periodos = PERIODOS;
  protected readonly folhasDeAula = FOLHAS_DE_AULA;
  protected readonly semana = [0, 1, 2, 3, 4, 5];
  protected readonly anos = { de: ANO_MINIMO, ate: ANO_MAXIMO };

  protected readonly painel = resource({ loader: () => this.servico.painel() });
  private readonly dados = computed(() => (this.painel.hasValue() ? this.painel.value() : null));

  protected readonly doc = signal<TipoFolha>('p');
  protected readonly lang = signal<'en' | 'es'>('en');
  protected readonly aula = signal<FolhaDeAula>('tips');
  private readonly agora = periodoAtual(hojeIso());
  protected readonly periodo = signal<Periodo>(this.agora.periodo);
  protected readonly ano = signal(this.agora.ano);
  private readonly limites = computed(() => limitesDo(this.periodo(), this.ano()));
  protected readonly inicio = linkedSignal(() => this.limites()[0]);
  protected readonly fim = linkedSignal(() => this.limites()[1]);
  protected readonly data = signal(hojeIso());
  protected readonly tema = signal('');

  protected readonly turmas = computed(() =>
    (this.dados()?.turmas ?? []).filter((t) => t.idioma === IDIOMA[this.lang()]),
  );
  protected readonly livros = computed(() =>
    (this.dados()?.livros ?? []).filter((l) => l.idioma === IDIOMA[this.lang()]),
  );
  protected readonly turmaId = linkedSignal<string, number | null>({
    source: this.lang,
    computation: () => null,
  });
  protected readonly turma = computed(
    () => this.turmas().find((t) => t.id === this.turmaId()) ?? null,
  );
  // A turma preenche o resto, e a pessoa pode trocar só para esta impressão.
  protected readonly livroId = linkedSignal(() => this.turma()?.livroId ?? null);
  protected readonly professor = linkedSignal(() => this.turma()?.professor ?? '');
  protected readonly horario = linkedSignal(() => {
    const t = this.turma();
    return t ? horarioDaTurma(t) : '';
  });
  protected readonly dias = linkedSignal<number[]>(() => {
    const t = this.turma();
    return t ? diasDaTurma(t) : [];
  });
  protected readonly alunos = linkedSignal(() => this.turma()?.alunos.join('\n') ?? '');

  /** Feriado ou recesso em que, desta vez, há aula. */
  private readonly comAula = signal<string[]>([]);
  protected readonly extras = signal<string[]>([]);
  private readonly temas = signal<string[]>([]);
  private readonly semTema = signal<string[]>([]);
  protected readonly pausas = computed(() =>
    pausas(this.dados()?.eventos ?? [], this.inicio(), this.fim()),
  );
  protected readonly periodoValido = computed(
    () => dataValida(this.inicio()) && dataValida(this.fim()) && this.inicio() <= this.fim(),
  );

  protected readonly pedido = computed<Pedido>(() => {
    const p = this.dados();
    const livro = this.livros().find((l) => l.id === this.livroId());
    // A folha segue a regra da turma, como o boletim. Com outro livro ou sem turma, a do livro.
    const turma = this.turma();
    const daTurma = turma?.livroId === livro?.id ? turma?.avaliacao : null;
    const [inicio, fim] = this.periodoValido() ? [this.inicio(), this.fim()] : ['', ''];
    const semAula = this.pausas().filter((e) => !this.comAula().includes(this.chave(e)));
    return {
      doc: this.doc(),
      lang: this.lang(),
      aula: this.aula(),
      periodo: this.periodo(),
      ano: this.ano(),
      inicio,
      fim,
      idias: this.dias(),
      semAula: inicio ? [...diasDosEventos(semAula, inicio, fim), ...this.extras()] : [],
      temas: this.temas(),
      semTema: this.semTema(),
      data: dataValida(this.data()) ? this.data() : hojeIso(),
      tema: this.tema().trim(),
      turma: this.turma()?.nome.toUpperCase() ?? '',
      livro: livro?.nome.toUpperCase() ?? '',
      avaliacao: daTurma ?? livro?.avaliacao ?? null,
      professor: this.professor().trim().toUpperCase(),
      horario: this.horario().trim(),
      nomes:
        this.doc() === 'tc'
          ? []
          : this.alunos()
              .split('\n')
              .map((x) => x.trim())
              .filter(Boolean),
      materiais: p?.materiais ?? [],
      pedidos: p?.pedidos ?? [],
      eventos: traduzirEventos(p?.eventos ?? [], this.lang()),
    };
  });
  protected readonly retrato = computed(() => emPe(this.pedido()));
  protected readonly tematicas = computed(() => {
    const pd = this.pedido();
    return [...tematicas(pd, datas(pd))].sort((a, b) => a - b).map((t) => iso(new Date(t)));
  });
  /** O que falta para a folha sair completa. */
  protected readonly aviso = computed(() => {
    const [doc, pd] = [this.doc(), this.pedido()];
    if (this.usa('dias') && !pd.idias.length) return 'gerador.falta_dias';
    if (this.usa('periodo') && !this.periodoValido()) return 'gerador.falta_periodo';
    if (doc === 'n' && semProva(pd)) return 'gerador.sem_prova';
    if (doc === 'ng' && !pd.avaliacao) return 'gerador.falta_livro';
    return null;
  });

  protected escolher(id: TipoFolha | TipoEnviado): void {
    const enviado = id === 'livro' || id === 'provas' ? id : null;
    this.enviado.set(enviado);
    if (!enviado) this.doc.set(id as TipoFolha);
  }
  protected usa = (p: Parte): boolean => PARTES[this.doc()].includes(p);
  protected chave = (e: EventoFolha): string => `${e.inicio} ${e.nome}`;
  protected temAula = (e: EventoFolha): boolean => this.comAula().includes(this.chave(e));
  protected curta = (d: string): string => `${d.slice(8)}/${d.slice(5, 7)}`;
  protected quando = (e: EventoFolha): string =>
    e.fim > e.inicio ? `${this.curta(e.inicio)} – ${this.curta(e.fim)}` : this.curta(e.inicio);

  protected alternarPausa(e: EventoFolha): void {
    const c = this.chave(e);
    this.comAula.update((l) => (l.includes(c) ? l.filter((x) => x !== c) : [...l, c]));
  }
  protected alternarDia(d: number): void {
    this.dias.update((l) => (l.includes(d) ? l.filter((x) => x !== d) : [...l, d].sort()));
  }
  protected mudarAno(valor: string): void {
    const n = Number(valor);
    if (Number.isInteger(n) && n >= ANO_MINIMO && n <= ANO_MAXIMO) this.ano.set(n);
  }
  protected incluirExtra(d: string): void {
    this.extras.update((l) => [...l, d].sort());
  }
  protected tirarExtra(d: string): void {
    this.extras.update((l) => l.filter((x) => x !== d));
  }
  protected incluirTema(d: string): void {
    this.semTema.update((l) => l.filter((x) => x !== d));
    this.temas.update((l) => [...l, d]);
  }
  protected tirarTema(d: string): void {
    this.temas.update((l) => l.filter((x) => x !== d));
    this.semTema.update((l) => [...l, d]);
  }
  protected receberPdf({ id, prova, pdf }: PdfRecebido): void {
    const trocar = (l: LivroDoGerador): LivroDoGerador => {
      if (!prova) return { ...l, pdf };
      const { [prova.lacuna]: _, ...outras } = l[prova.parte];
      return { ...l, [prova.parte]: pdf ? { ...outras, [prova.lacuna]: pdf } : outras };
    };
    this.painel.update(
      (p) => p && { ...p, livros: p.livros.map((l) => (l.id === id ? trocar(l) : l)) },
    );
  }
  protected guardar(p: PainelGerador): void {
    this.painel.set(p);
  }
  protected imprimir(): void {
    window.print();
  }
}
