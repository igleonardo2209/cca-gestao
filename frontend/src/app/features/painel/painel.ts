import {
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  linkedSignal,
  resource,
  ResourceStatus,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import {
  mdiAccountAlert,
  mdiAccountGroup,
  mdiAccountOff,
  mdiChevronRight,
  mdiHumanMaleBoard,
} from '@mdi/js';
import { AvisosService } from '../../core/avisos.service';
import { SessaoService } from '../../core/sessao.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { ConfirmacaoService } from '../../shared/confirmacao';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { DataLocalPipe } from '../../shared/formatos';
import { Recorte, VerMais } from '../../shared/ver-mais';
import { Icone } from '../../shared/icone';
import { MovimentoPipe } from '../../shared/linha-do-tempo';
import { ListaAndamento } from '../andamento/lista-andamento';
import { BlocoEvento } from '../calendario/bloco-evento';
import { ListaComunicados } from '../comunicados/lista-comunicados';
import { ListaNotificacoes } from '../notificacoes/lista-notificacoes';
import { NotificacoesService } from '../notificacoes/notificacoes.service';
import { CartaoFalhas } from '../falhas/cartao-falhas';
import { ProximaAula } from '../frequencia/proxima-aula';
import { PendenciasDePlano } from '../planejamento/pendencias';
import { SeloTurma } from '../planejamento/selo-turma';
import { CartaoSolicitacoes } from '../solicitacoes/cartao-solicitacoes';
import { CartaoProximoLivro } from '../proximo-livro/cartao-proximo-livro';
import { CartaoGrafico } from './cartao-grafico';
import { escolhidos } from './catalogo';
import { ListaAniversariantes } from './lista-aniversariantes';
import { ListaRisco } from './lista-risco';
import { LivrosPendentes } from './livros-pendentes';
import {
  DadosGraficos,
  FiltrosGraficos,
  IdGrafico,
  Motivo,
  Periodo,
  PERIODOS,
  PreferenciasPainel,
} from './modelos';
import { Numero } from './numero';
import { PainelService } from './painel.service';
import { Personalizar } from './personalizar';
import { saudacao } from './saudacao';

/** Página inicial. Cada pessoa escolhe os cartões; os filtros dos gráficos ficam no endereço. */
@Component({
  imports: [
    ListaAndamento,
    ListaComunicados,
    ListaNotificacoes,
    BlocoEvento,
    CabecalhoPagina,
    CartaoFalhas,
    CartaoGrafico,
    CartaoProximoLivro,
    CartaoSolicitacoes,
    DataLocalPipe,
    Estado,
    Etiqueta,
    Icone,
    ListaAniversariantes,
    ListaRisco,
    LivrosPendentes,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MovimentoPipe,
    Numero,
    PendenciasDePlano,
    Personalizar,
    ProximaAula,
    RouterLink,
    SeloTurma,
    TranslocoDirective,
    VerMais,
  ],
  templateUrl: './painel.html',
  styleUrl: './painel.scss',
})
export class PaginaPainel {
  private readonly servico = inject(PainelService);
  private readonly t = inject(TranslocoService);
  private readonly router = inject(Router);
  private readonly avisos = inject(AvisosService);
  private readonly confirmacao = inject(ConfirmacaoService);
  protected readonly sessao = inject(SessaoService);
  protected readonly notificacoes = inject(NotificacoesService);
  readonly periodo = input<string>();
  readonly idioma = input<string>();
  readonly turma = input<string>();
  readonly professor = input<string>();

  protected readonly icones = {
    ativos: mdiAccountGroup,
    inativos: mdiAccountOff,
    turmas: mdiHumanMaleBoard,
    risco: mdiAccountAlert,
    seta: mdiChevronRight,
  };
  protected readonly periodos = PERIODOS;
  protected readonly motivosDeNota: Motivo[] = ['REPROVACAO', 'MEDIA', 'BAIXO', 'PENDENTES'];
  protected readonly motivosDeFrequencia: Motivo[] = ['FREQUENCIA'];
  protected readonly primeiroNome = computed(() => this.sessao.atual()?.nome.split(' ')[0] ?? '');
  protected readonly saudacao = signal(saudacao());

  constructor() {
    // Quem deixa a página aberta vê a saudação mudar com a hora.
    const relogio = setInterval(() => this.saudacao.set(saudacao()), 60_000);
    inject(DestroyRef).onDestroy(() => clearInterval(relogio));
  }

  protected readonly pagina = resource({ loader: () => this.servico.obter() });
  protected readonly dados = computed(() =>
    this.pagina.hasValue() ? this.pagina.value() : undefined,
  );
  private readonly salvas = linkedSignal(() => this.dados()?.preferencias ?? null);
  protected readonly escolha = computed(() => escolhidos(this.salvas(), this.sessao));
  /** Cópia em edição; `null` fora do modo de personalizar. */
  protected readonly rascunho = signal<PreferenciasPainel | null>(null);
  protected readonly ocupado = signal(false);

  // ───────────── Gráficos ─────────────

  protected readonly filtros = computed((): FiltrosGraficos => ({
    periodo: PERIODOS.find((p) => p === this.periodo()) ?? '180',
    idioma: this.idioma() ?? '',
    turma: this.turma() ?? '',
    professor: this.professor() ?? '',
  }));
  protected readonly primeiroGrafico = computed(
    () => this.escolha().itens.find((i) => i.id.startsWith('grafico_'))?.id,
  );
  protected readonly graficos = resource({
    params: () => (this.primeiroGrafico() ? this.filtros() : undefined),
    loader: ({ params }) => this.servico.graficos(params),
  });
  /** Ao trocar o filtro, os gráficos anteriores ficam na tela até os novos chegarem. */
  protected readonly series = linkedSignal<
    { status: ResourceStatus; valor?: DadosGraficos },
    DadosGraficos | undefined
  >({
    source: () => ({
      status: this.graficos.status(),
      valor: this.graficos.hasValue() ? this.graficos.value() : undefined,
    }),
    computation: ({ status, valor }, antes) =>
      valor ?? (status === 'loading' ? antes?.value : undefined),
  });
  protected readonly idiomas = computed(() => [
    ...new Set(this.dados()?.turmas.map((t) => t.idioma)),
  ]);
  protected readonly professores = computed(() => [
    ...new Map(this.dados()?.turmas.map((t) => [t.professorId, t.professor])),
  ]);
  protected readonly filtrado = computed(() => {
    const f = this.filtros();
    return f.periodo !== '180' || !!(f.idioma || f.turma || f.professor);
  });

  protected readonly verFiltros = signal<boolean | null>(null);
  /** Abertos sozinhos quando o endereço já traz algum filtro. */
  protected readonly mostraFiltros = computed(
    () => !!this.primeiroGrafico() && (this.verFiltros() ?? this.filtrado()),
  );
  protected readonly emTurmas = (n: string) => this.t.translate('painel.turmas_n', { n });

  protected readonly graficoDe = (id: string) => id.replace('grafico_', '') as IdGrafico;
  protected readonly ehGrafico = (id: string) => id.startsWith('grafico_');
  protected readonly atalhos = computed(() => {
    const itens = this.sessao.menu().flatMap((g) => g.itens);
    return this.escolha().atalhos.flatMap((a) => itens.filter((i) => i.id === a));
  });
  protected readonly deHoje = computed(
    () => this.dados()?.aniversariantes.filter((a) => a.hoje) ?? [],
  );
  /** Os cartões compridos mostram o começo e abrem o resto no "Ver mais" (D140). */
  protected readonly aniversarios = new Recorte(this.deHoje, () => 4);
  protected readonly lotacao = new Recorte(
    () => this.dados()?.lotacao ?? [],
    () => 4,
  );
  protected readonly atividades = new Recorte(
    () => this.dados()?.atividades ?? [],
    () => 4,
  );
  protected readonly avisosNovos = new Recorte(this.notificacoes.recentes, () => 3);

  protected filtrar(
    mudanca: Partial<Record<keyof FiltrosGraficos, Periodo | string | null>>,
  ): void {
    void this.router.navigate([], {
      queryParams: mudanca,
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
  protected limpar(): void {
    this.filtrar({ periodo: null, idioma: null, turma: null, professor: null });
  }

  // ───────────── Personalização ─────────────

  protected personalizar(): void {
    this.rascunho.set(this.escolha());
  }
  protected salvar(): Promise<void> {
    return this.gravar('painel.salvo', () => this.servico.salvar(this.rascunho()!));
  }
  protected async restaurar(): Promise<void> {
    const sim = await this.confirmacao.perguntar({
      titulo: 'painel.restaurar_titulo',
      texto: 'painel.restaurar_texto',
      confirmar: 'painel.restaurar',
    });
    if (!sim) return;
    await this.gravar('painel.restaurado', async () => {
      await this.servico.restaurar();
      return null;
    });
  }
  private async gravar(
    aviso: string,
    acao: () => Promise<PreferenciasPainel | null>,
  ): Promise<void> {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    try {
      this.salvas.set(await acao());
      this.rascunho.set(null);
      this.avisos.sucesso(aviso);
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupado.set(false);
    }
  }

  podeSair = () => {
    const r = this.rascunho();
    if (!r || JSON.stringify(r) === JSON.stringify(this.escolha())) return true;
    return this.confirmacao.perguntar({
      titulo: 'sair.titulo',
      texto: 'sair.texto',
      confirmar: 'sair.confirmar',
    });
  };
}
