import { Component, computed, inject, linkedSignal, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { AvisosService } from '../../core/avisos.service';
import { SessaoService } from '../../core/sessao.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { ConfirmacaoService } from '../../shared/confirmacao';
import { Estado } from '../../shared/estado';
import { DataLocalPipe, dataValida, hojeIso, somarDias } from '../../shared/formatos';
import { CriterioChampions, ItemSemana, trimestreDe, TurmaDaSemana } from '../tv/modelos';
import { TvService } from '../tv/tv.service';
import { JanelaCriterio } from './janela-criterio';
import { ListaPontos } from './lista-pontos';
import { SeloPonto } from './selo-ponto';

const MAX = 999;

/** CCA Champions: o histórico de todas as turmas, pontos da semana, classificação e formas de pontuar. */
@Component({
  imports: [
    CabecalhoPagina,
    DataLocalPipe,
    Estado,
    ListaPontos,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    RouterLink,
    SeloPonto,
    TranslocoDirective,
  ],
  templateUrl: './champions.html',
  styles: `
    ul {
      display: grid;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li,
    .linha {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 16px;
    }
    li {
      padding: 12px 0;
      border-top: 1px solid var(--linha);
    }
    li > :first-child {
      flex: 1 1 240px;
      min-width: 0;
      overflow-wrap: anywhere;
    }
    li p {
      margin: 0;
      font-weight: 600;
    }
    .linha {
      justify-content: space-between;
    }
    .como {
      gap: 12px;
      padding: 16px 20px;
    }
    .como ul {
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr));
      gap: 8px 20px;
    }
    .como li {
      gap: 8px 12px;
      padding: 0;
      border: 0;
    }
    .como li > :first-child {
      flex: none;
    }
    .como li > div:nth-child(2) {
      flex: 1 1 150px;
      min-width: 0;
      overflow-wrap: anywhere;
    }
    .mais {
      justify-self: center;
      align-self: center;
    }
    .posicao {
      min-width: 2ch;
      font-weight: 700;
    }
    .turma {
      display: flex;
      gap: 10px;
    }
    .semana {
      max-width: 280px;
    }
    .fichas {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .fichas button {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-height: 44px;
      padding: 0 16px;
      border: 1px solid var(--linha);
      border-radius: 22px;
      background: var(--superficie);
      color: inherit;
      font: inherit;
      font-weight: 600;
      cursor: pointer;
    }
    .fichas button[aria-pressed='true'] {
      border-color: transparent;
      background: #0f1f7a;
      color: #fff;
    }
    .fichas b {
      padding: 0 8px;
      border-radius: 12px;
      background: #cf0c15;
      color: #fff;
      font-size: 0.8125rem;
    }
    fieldset {
      min-width: 0;
      margin: 0;
      padding: 16px 0 0;
      border: 0;
      border-top: 1px solid var(--linha);
    }
    legend {
      float: left;
      width: 100%;
      margin-bottom: 12px;
      font-weight: 700;
    }
    legend + * {
      clear: both;
    }
    .quantos {
      max-width: 200px;
      margin-top: 16px;
    }
  `,
})
export class PaginaChampions {
  private readonly servico = inject(TvService);
  private readonly avisos = inject(AvisosService);
  private readonly confirmacao = inject(ConfirmacaoService);
  private readonly janela = inject(MatDialog);
  private readonly sessao = inject(SessaoService);
  protected readonly podeLancar = this.sessao.pode('champions:lancar');
  protected readonly podeEditar = this.sessao.pode('champions:editar');
  protected readonly podeVerClube = this.sessao.pode('clube:ver');
  protected readonly podeVerThematic = this.sessao.pode('thematic:ver');
  protected readonly podeVerPainel = this.sessao.pode('tv:ver');
  protected readonly hoje = hojeIso();
  protected readonly max = MAX;
  protected readonly trimestreDeHoje = trimestreDe(this.hoje);
  protected readonly data = signal(this.hoje);
  protected readonly ocupado = signal(false);
  protected readonly turmaId = signal<number | null>(null);
  protected readonly pagina = resource({
    params: () => this.data(),
    loader: ({ params }) => this.servico.semana(params),
  });
  /** Todas as turmas juntas, do mais novo para o mais antigo. */
  protected readonly historico = resource({ loader: () => this.servico.historico('geral') });
  protected readonly aVista = signal(5);
  /** Ficam no topo da página: ao trocar de semana, continuam lá enquanto a nova chega. */
  protected readonly criterios = linkedSignal<
    CriterioChampions[] | undefined,
    CriterioChampions[] | undefined
  >({
    source: () => (this.pagina.hasValue() ? this.pagina.value().criterios : undefined),
    computation: (novos, antes) => novos ?? antes?.value,
  });
  protected readonly fim = computed(() => somarDias(this.pagina.value()!.semana, 6));
  protected readonly trimestre = computed(() => trimestreDe(this.pagina.value()!.semana));
  protected readonly turma = computed(() =>
    this.pagina.hasValue()
      ? this.pagina.value().turmas.find((t) => t.id === this.turmaId())
      : undefined,
  );
  /** O que está na tela, por critério. Recomeça ao trocar de turma ou de semana. */
  protected readonly itens = linkedSignal<Record<number, ItemSemana>>(() =>
    Object.fromEntries(
      (this.pagina.hasValue() ? this.pagina.value().criterios : []).map(({ id }) => {
        const i = this.turma()?.itens.find((x) => x.criterioId === id);
        return [
          id,
          { criterioId: id, quantidade: i?.quantidade ?? 0, alunoIds: i?.alunoIds ?? [] },
        ];
      }),
    ),
  );
  protected readonly mudou = signal(false);
  protected readonly total = computed(() => {
    const t = this.turma();
    if (!t) return 0;
    return this.pagina
      .value()!
      .criterios.reduce(
        (s, c) => s + this.itens()[c.id].quantidade * this.valor(t, c.id),
        this.somadoSozinho(t),
      );
  });

  /** O que já foi lançado mantém o valor daquela semana. */
  protected valor(t: TurmaDaSemana, criterioId: number): number {
    return (
      t.itens.find((i) => i.criterioId === criterioId)?.pontos ??
      this.pagina.value()!.criterios.find((c) => c.id === criterioId)!.pontos
    );
  }
  protected somado(t: TurmaDaSemana): number {
    return t.itens.reduce((s, i) => s + i.quantidade * i.pontos, 0) + this.somadoSozinho(t);
  }
  private somadoSozinho(t: TurmaDaSemana): number {
    return t.automaticos.reduce((s, i) => s + i.pontos, 0);
  }
  protected automatico(t: TurmaDaSemana, criterioId: number) {
    return t.automaticos.find((i) => i.criterioId === criterioId);
  }
  /** O que pontua sozinho só se lança à mão em turma sem aluno cadastrado. */
  protected aMao(t: TurmaDaSemana, c: CriterioChampions): boolean {
    return (
      !this.automatico(t, c.id) || !t.alunos.length || t.itens.some((i) => i.criterioId === c.id)
    );
  }
  /** Com tudo automático, não há o que salvar. */
  protected temAMao(t: TurmaDaSemana): boolean {
    return this.pagina.value()!.criterios.some((c) => this.aMao(t, c));
  }
  protected async escolher(id: number): Promise<void> {
    if (id === this.turmaId() || !(await this.podeSair())) return;
    this.mudou.set(false);
    this.turmaId.set(id);
  }
  protected async mudarData(campo: HTMLInputElement): Promise<void> {
    const nova = campo.value;
    if (!dataValida(nova) || nova > this.hoje || !(await this.podeSair())) {
      campo.value = this.data();
      return;
    }
    this.mudou.set(false);
    this.data.set(nova);
  }
  protected marcar(criterioId: number, alunoId: number): void {
    const { alunoIds } = this.itens()[criterioId];
    const nova = alunoIds.includes(alunoId)
      ? alunoIds.filter((id) => id !== alunoId)
      : [...alunoIds, alunoId];
    this.mudar({ criterioId, alunoIds: nova, quantidade: nova.length });
  }
  protected contar(criterioId: number, valor: string): void {
    const n = Math.min(MAX, Math.max(0, Math.floor(Number(valor)) || 0));
    this.mudar({ criterioId, alunoIds: [], quantidade: n });
  }
  private mudar(i: ItemSemana): void {
    this.itens.update((x) => ({ ...x, [i.criterioId]: i }));
    this.mudou.set(true);
  }

  protected async salvar(t: TurmaDaSemana): Promise<void> {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    try {
      this.pagina.set(
        await this.servico.lancar(this.pagina.value()!.semana, t.id, Object.values(this.itens())),
      );
      this.mudou.set(false);
      this.historico.reload();
      this.avisos.sucesso('champions.salvo');
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupado.set(false);
    }
  }

  protected async editarCriterio(c: CriterioChampions | null): Promise<void> {
    // Mudar as formas de pontuar recomeça o que está marcado na tela.
    if (!(await this.podeSair())) return;
    const ref = this.janela.open<JanelaCriterio, CriterioChampions | null, CriterioChampions[]>(
      JanelaCriterio,
      { data: c, width: '520px' },
    );
    const criterios = await firstValueFrom(ref.afterClosed());
    if (criterios) this.mostrar(criterios, 'champions.criterio_salvo');
  }
  protected async apagarCriterio(c: CriterioChampions): Promise<void> {
    if (this.ocupado() || !(await this.podeSair())) return;
    const ok = await this.confirmacao.perguntar({
      titulo: 'champions.remover_titulo',
      texto: 'champions.remover_texto',
      confirmar: 'champions.remover',
      dados: { nome: c.nome },
    });
    if (!ok) return;
    this.ocupado.set(true);
    try {
      this.mostrar(await this.servico.apagarCriterio(c.id), 'champions.criterio_removido');
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupado.set(false);
    }
  }
  private mostrar(criterios: CriterioChampions[], aviso: string): void {
    this.pagina.set({ ...this.pagina.value()!, criterios });
    this.historico.reload();
    this.mudou.set(false);
    this.avisos.sucesso(aviso);
  }

  podeSair = async (): Promise<boolean> =>
    !this.mudou() ||
    this.confirmacao.perguntar({
      titulo: 'champions.sair_titulo',
      texto: 'champions.sair_texto',
      confirmar: 'champions.sair_confirmar',
    });
}
