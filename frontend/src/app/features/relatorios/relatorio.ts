import { DOCUMENT } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import {
  ApplicationRef,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  resource,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { AvisosService } from '../../core/avisos.service';
import { SessaoService } from '../../core/sessao.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Estado } from '../../shared/estado';
import { hojeIso } from '../../shared/formatos';
import { Celula, Coluna, Tabela } from '../../shared/tabela';
import { CelulasRelatorio } from './celulas';
import { FolhaRelatorio } from './folha-relatorio';
import {
  ColunaRelatorio,
  FiltrosRelatorio,
  LinhaRelatorio,
  OpcoesRelatorio,
  Relatorio,
  RELATORIOS,
} from './modelos';

/** Na tela, a folha mostra só o começo dos relatórios grandes. O papel e a planilha levam tudo. */
const LINHAS_NA_TELA = 150;

type Campo = keyof FiltrosRelatorio;
interface Selecao {
  id: Campo;
  opcoes: { valor: string; nome: string }[];
  semTodos?: boolean;
}

/** Um relatório: filtros, tabela na tela, folha para imprimir e planilha. */
@Component({
  imports: [
    CabecalhoPagina,
    Celula,
    Estado,
    FolhaRelatorio,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    RouterLink,
    Tabela,
    TranslocoDirective,
  ],
  templateUrl: './relatorio.html',
  styleUrl: './relatorio.scss',
  host: { '(window:beforeprint)': 'prepararPapel()' },
})
export class PaginaRelatorio {
  private readonly http = inject(HttpClient);
  private readonly sessao = inject(SessaoService);
  private readonly avisos = inject(AvisosService);
  private readonly textos = inject(TranslocoService);
  private readonly app = inject(ApplicationRef);
  private readonly documento = inject(DOCUMENT);
  protected readonly celulas = inject(CelulasRelatorio);
  readonly id = input.required<string>();

  protected readonly definicao = computed(() =>
    RELATORIOS.find((r) => r.id === this.id() && r.exige.every((p) => this.sessao.pode(p))),
  );
  protected readonly filtros = linkedSignal<string, FiltrosRelatorio>({
    source: this.id,
    computation: () => ({}),
  });
  protected readonly temFiltro = computed(() => Object.values(this.filtros()).some(Boolean));
  /** No celular os filtros começam fechados: senão os dados ficam uma tela inteira abaixo. */
  protected readonly largo = window.matchMedia('(min-width: 768px)').matches;
  protected readonly modos = ['folha', 'tabela'] as const;
  /** No celular a folha inteira ficaria ilegível: começa pela tabela. */
  protected readonly modo = signal<'folha' | 'tabela'>(this.largo ? 'folha' : 'tabela');
  protected readonly gerando = signal(false);
  /** A folha tem todas as linhas: só é montada na hora de imprimir. */
  protected readonly noPapel = linkedSignal({
    source: () => [this.id(), this.filtros()],
    computation: () => false,
  });
  protected readonly invertido = computed(() => {
    const { de, ate, min, max } = this.filtros();
    return !!(de && ate && de > ate) || !!(min && max && Number(min) > Number(max));
  });

  protected readonly opcoes = resource({
    loader: () => firstValueFrom(this.http.get<OpcoesRelatorio>('/api/relatorios')),
  });
  protected readonly dados = resource({
    params: () =>
      this.definicao() && !this.invertido()
        ? { id: this.id(), busca: this.filtros() as Record<string, string> }
        : undefined,
    loader: ({ params: { id, busca } }) => {
      const q = new URLSearchParams(Object.entries(busca).filter(([, v]) => v)).toString();
      return firstValueFrom(this.http.get<Relatorio>(`/api/relatorios/${id}${q ? `?${q}` : ''}`));
    },
  });
  protected readonly pronto = computed(
    () => this.dados.hasValue() && this.dados.value()!.linhas.length > 0,
  );

  protected readonly parcial = computed(
    () =>
      !this.noPapel() &&
      this.dados.hasValue() &&
      this.dados.value()!.linhas.length > LINHAS_NA_TELA,
  );
  protected readonly naFolha = computed(() => {
    const linhas = this.dados.hasValue() ? this.dados.value()!.linhas : [];
    return this.parcial() ? linhas.slice(0, LINHAS_NA_TELA) : linhas;
  });

  protected readonly selecoes = computed<Selecao[]>(() => {
    const d = this.definicao();
    if (!d || !this.opcoes.hasValue()) return [];
    const o = this.opcoes.value();
    const simples = (v: (string | number)[]) =>
      v.map((x) => ({ valor: String(x), nome: String(x) }));
    const nomes = (v: { id: number; nome: string }[]) =>
      v.map((x) => ({ valor: String(x.id), nome: x.nome }));
    const anoAtual = hojeIso().slice(0, 4);
    const todas: Selecao[] = [
      { id: 'situacao', opcoes: simples(d.situacoes ?? []) },
      {
        id: 'ano',
        // Nos relatórios por período o ano atual já é o padrão.
        semTodos: d.filtros.includes('periodo'),
        opcoes: simples(o.anos).sort(
          (a, b) => Number(b.valor === anoAtual) - Number(a.valor === anoAtual),
        ),
      },
      { id: 'idioma', opcoes: simples(o.idiomas) },
      { id: 'nivel', opcoes: simples(o.niveis) },
      { id: 'turma', opcoes: nomes(o.turmas) },
      { id: 'livro', opcoes: nomes(o.livros) },
      { id: 'professor', opcoes: nomes(o.professores) },
    ];
    return todas.filter((s) => (d.filtros as string[]).includes(s.id));
  });
  protected readonly campos = computed(() => {
    const f = this.definicao()?.filtros ?? [];
    const campo = (id: Campo, tipo: string) => ({ id, tipo });
    return [
      ...(f.includes('aluno') ? [campo('aluno', 'search')] : []),
      ...(f.includes('periodo') ? [campo('de', 'date'), campo('ate', 'date')] : []),
      ...(f.includes('faixa') ? [campo('min', 'number'), campo('max', 'number')] : []),
    ];
  });

  protected readonly numerica = (c: ColunaRelatorio) =>
    c.tipo === 'numero' || c.tipo === 'percentual';
  protected readonly colunas = computed<Coluna<LinhaRelatorio>[]>(() =>
    (this.dados.hasValue() ? this.dados.value()!.colunas : []).map((c) => ({
      id: c.id,
      rotulo: `relatorios.c_${c.id}`,
      numerica: this.numerica(c),
      // Sem valor fica antes de zero na ordem.
      valor: (l) => l[c.id] ?? (this.numerica(c) ? -1 : ''),
    })),
  );
  protected readonly termos = computed(() => {
    const colunas = this.dados.hasValue() ? this.dados.value()!.colunas : [];
    return (l: LinhaRelatorio) => this.celulas.linha(l, colunas);
  });

  /** Período e filtros em uso, por extenso: o papel e a planilha precisam se explicar sozinhos. */
  protected readonly descritos = computed<[string, string][]>(() => {
    const t = (chave: string) => this.textos.translate(chave);
    const f = this.filtros();
    const r = this.dados.hasValue() ? this.dados.value()! : null;
    const lista: [string, string][] = [];
    if (r?.de && r.ate)
      lista.push([
        t('relatorios.periodo'),
        `${this.celulas.texto(r.de, 'data')} – ${this.celulas.texto(r.ate, 'data')}`,
      ]);
    for (const s of this.selecoes()) {
      const o = s.opcoes.find((x) => x.valor === f[s.id]);
      if (o && !(s.id === 'ano' && r?.de))
        lista.push([t(`relatorios.f_${s.id}`), s.id === 'situacao' ? t(o.nome) : o.nome]);
    }
    for (const c of this.campos())
      if (f[c.id] && c.tipo !== 'date') lista.push([t(`relatorios.f_${c.id}`), f[c.id]!]);
    lista.push([t('relatorios.gerado'), this.celulas.texto(hojeIso(), 'data')]);
    return lista;
  });

  protected readonly faixa = computed(() => {
    const r = this.dados.hasValue() ? this.dados.value()! : null;
    const data = (d: string) => this.celulas.texto(d, 'data');
    return r?.de && r.ate ? `${data(r.de)} – ${data(r.ate)}` : data(hojeIso());
  });

  protected mudar(campo: Campo, valor: string): void {
    this.filtros.update((f) => {
      const novo = { ...f, [campo]: valor.trim() };
      // O ano escolhido vale no lugar das datas digitadas antes.
      return campo === 'ano' ? { ...novo, de: '', ate: '' } : novo;
    });
  }
  protected recarregar(): void {
    this.opcoes.reload();
    this.dados.reload();
  }
  /** Também quando a pessoa usa o atalho do navegador. A folha precisa existir antes de ele medir a página. */
  protected prepararPapel(): void {
    if (this.noPapel() || !this.pronto()) return;
    this.noPapel.set(true);
    this.app.tick();
  }
  protected imprimir(): void {
    this.prepararPapel();
    window.print();
  }
  protected async excel(): Promise<void> {
    this.gerando.set(true);
    try {
      const r = this.dados.value()!;
      const arquivo = await this.celulas.planilha(r, this.descritos());
      const url = URL.createObjectURL(arquivo);
      const a = this.documento.createElement('a');
      a.href = url;
      a.download = `${r.id.replace('_', '-')}-${hojeIso()}.xlsx`;
      a.click();
      // O Safari lê o arquivo depois do clique.
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.gerando.set(false);
    }
  }
}
