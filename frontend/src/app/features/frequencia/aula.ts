import { Avatar } from '../../shared/avatar';
import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  computed,
  effect,
  inject,
  input,
  resource,
  signal,
  viewChild,
} from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { mdiTimerOutline } from '@mdi/js';
import { TranslocoDirective } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { AvisosService } from '../../core/avisos.service';
import { SessaoService } from '../../core/sessao.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Campo } from '../../shared/campo';
import { ConfirmacaoService } from '../../shared/confirmacao';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { DataLocalPipe } from '../../shared/formatos';
import { conferir, confirmarSaida } from '../../shared/formularios';
import { HorariosPipe } from '../../shared/horarios';
import { intervalo, MAX_PAGINAS, numero } from '../andamento/modelos';
import { CamposPlano } from '../planejamento/campos-plano';
import { ConferenciaTarefa } from './conferencia-tarefa';
import { DataAulaPipe } from './data-aula';
import { FrequenciaService } from './frequencia.service';
import { Icone } from '../../shared/icone';
import { JanelaCronometro } from '../cronometro/janela-cronometro';
import { JanelaJustificar } from './janela-justificar';
import { GrupoPresenca, grupoPresenca, ListaChamada } from './lista-chamada';
import { ListaCorrecoes } from './lista-correcoes';
import { temTarefa } from './tarefas';
import { TextoTarefa } from './texto-tarefa';
import { Aula, ConteudoAula, PresencaAluno, PresencaEnviada, TOM_PRESENCA } from './modelos';

/** Uma aula: antes de salvar, chamada e conteúdo juntos; depois, consulta, conteúdo e correção. */
@Component({
  imports: [
    Avatar,
    CabecalhoPagina,
    Campo,
    CamposPlano,
    ConferenciaTarefa,
    DataAulaPipe,
    DataLocalPipe,
    Estado,
    Etiqueta,
    HorariosPipe,
    Icone,
    ListaChamada,
    ListaCorrecoes,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    NgTemplateOutlet,
    ReactiveFormsModule,
    RouterLink,
    TextoTarefa,
    TranslocoDirective,
  ],
  templateUrl: './aula.html',
  styles: `
    button cca-icone {
      display: inline-block;
      margin-right: 6px;
      vertical-align: middle;
    }
    .paginas {
      grid-template-columns: repeat(2, minmax(0, 220px));
    }
    .tarefa {
      grid-template-columns: repeat(3, minmax(0, 220px));
    }
    @media (max-width: 767px) {
      .tarefa {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      .tarefa mat-form-field {
        grid-column: 1 / -1;
      }
    }
  `,
})
export class PaginaAula {
  private readonly servico = inject(FrequenciaService);
  private readonly avisos = inject(AvisosService);
  private readonly confirmacao = inject(ConfirmacaoService);
  private readonly janela = inject(MatDialog);
  protected readonly iconeCronometro = mdiTimerOutline;
  private readonly fb = inject(FormBuilder);
  readonly turmaId = input.required<string>();
  readonly data = input.required<string>();

  protected readonly tons = TOM_PRESENCA;
  protected readonly podeRepor = inject(SessaoService).pode('reposicoes:marcar');
  protected readonly intervalo = intervalo;
  protected readonly temTarefa = temTarefa;
  protected readonly unidades = computed(() =>
    Array.from({ length: this.aula()?.unidades ?? 0 }, (_, i) => i + 1),
  );
  protected readonly ocupado = signal(false);
  protected readonly corrigindo = signal(false);
  protected readonly pagina = resource({
    params: () => ({ turmaId: Number(this.turmaId()), data: this.data() }),
    loader: ({ params }) => this.servico.obter(params.turmaId, params.data),
  });
  protected readonly aula = computed(() =>
    this.pagina.hasValue() ? this.pagina.value() : undefined,
  );
  protected readonly correcaoPendente = computed(() =>
    this.aula()?.correcoes.some((c) => c.situacao === 'PENDENTE'),
  );
  protected readonly form = this.fb.nonNullable.group({
    presencas: this.fb.array<GrupoPresenca>([]),
    conteudo: this.fb.group({
      conteudo: this.fb.nonNullable.control(''),
      atividades: this.fb.nonNullable.control(''),
      observacao: this.fb.nonNullable.control(''),
      tarefa: this.fb.nonNullable.control(''),
      tarefaUnidade: this.fb.control<number | null>(null, (c) => this.validarUnidade(c)),
      tarefaDe: this.fb.control<number | null>(null, (c) => this.validarPaginaTarefa(c)),
      tarefaAte: this.fb.control<number | null>(null, (c) => this.validarPaginaTarefa(c)),
      paginaDe: this.fb.control<number | null>(null, (c) => this.validarPagina(c)),
      paginaAte: this.fb.control<number | null>(null, (c) => this.validarPagina(c)),
    }),
    motivo: '',
  });

  private mostrada = '';

  constructor() {
    effect(() => {
      const a = this.aula();
      if (a) this.preencher(a);
    });
  }

  private preencher(a: Aula): void {
    const texto = this.form.controls.conteudo;
    // Justificar ou corrigir não pode apagar o conteúdo que a pessoa está digitando.
    const rascunho =
      texto.dirty && this.mostrada === a.turmaId + a.data ? texto.getRawValue() : null;
    this.mostrada = a.turmaId + a.data;
    this.form.controls.presencas.clear();
    for (const x of a.alunos) this.form.controls.presencas.push(grupoPresenca(this.fb, x));
    const { conteudo, atividades, observacao, tarefa } = a;
    this.form.reset({
      conteudo: {
        conteudo,
        atividades,
        observacao,
        tarefa,
        tarefaUnidade: a.tarefaUnidade,
        tarefaDe: a.tarefaPaginas?.de ?? null,
        tarefaAte: a.tarefaPaginas?.ate ?? null,
        // Antes de registrar, já propõe continuar de onde a turma parou.
        paginaDe: a.paginas?.de ?? (a.registro ? null : a.livroPaginas.proxima),
        paginaAte: a.paginas?.ate ?? null,
      },
      motivo: '',
    });
    // O reset também limpou a lista: volta a situação de cada aluno.
    a.alunos.forEach((x, i) =>
      this.form.controls.presencas.at(i).reset({
        alunoId: x.id,
        nome: x.nome,
        situacao: x.situacao,
        justificativa: x.justificativa,
      }),
    );
    if (rascunho) {
      texto.setValue(rascunho);
      texto.markAsDirty();
    }
    this.conferirTarefa();
    this.corrigindo.set(false);
  }

  /** A última página é a que vale: sem ela, a aula fica sem páginas. */
  private validarPagina(c: AbstractControl<number | null>): ValidationErrors | null {
    const grupo = c.parent?.controls as Record<string, AbstractControl> | undefined;
    if (!grupo) return null;
    const [de, ate, esta] = [grupo['paginaDe'], grupo['paginaAte'], c].map((x) => numero(x.value));
    if (ate === null) return null;
    const total = this.aula()?.livroPaginas.total ?? MAX_PAGINAS;
    if (!Number.isInteger(esta) || esta! < 1 || esta! > total) return { pagina: true };
    return c === grupo['paginaAte'] && de !== null && ate < de ? { pagina_ordem: true } : null;
  }
  /** O caderno de exercícios tem páginas próprias: não vale o total do livro. */
  private validarPaginaTarefa(c: AbstractControl<number | null>): ValidationErrors | null {
    const grupo = c.parent?.controls as Record<string, AbstractControl> | undefined;
    const [de, ate, esta] = [grupo?.['tarefaDe'], grupo?.['tarefaAte'], c].map((x) =>
      numero(x?.value ?? null),
    );
    // Com a última e sem a primeira, falta dizer onde começa. Só a primeira é uma página só.
    if (esta === null) return ate !== null && c === grupo?.['tarefaDe'] ? { required: true } : null;
    if (!Number.isInteger(esta) || esta < 1 || esta > MAX_PAGINAS) return { pagina_tarefa: true };
    return c === grupo?.['tarefaAte'] && de !== null && esta < de ? { pagina_ordem: true } : null;
  }
  /** Sem a unidade não dá para saber em qual prova a tarefa conta. */
  private validarUnidade(c: AbstractControl<number | null>): ValidationErrors | null {
    const a = this.aula();
    const v = c.parent?.getRawValue() as Record<string, string | number | null> | undefined;
    if (!a?.unidades || !v || c.value !== null) return null;
    // Tarefa antiga, de antes desta escolha, pode continuar sem unidade.
    if (a.registro && temTarefa(a) && a.tarefaUnidade === null) return null;
    const passou = String(v['tarefa'] ?? '').trim() || numero(v['tarefaDe']) !== null;
    return passou ? { unidade: true } : null;
  }
  protected conferirTarefa(): void {
    const { tarefaUnidade, tarefaDe, tarefaAte } = this.form.controls.conteudo.controls;
    for (const c of [tarefaUnidade, tarefaDe, tarefaAte]) c.updateValueAndValidity();
  }
  protected conferirPaginas(): void {
    const { paginaDe, paginaAte } = this.form.controls.conteudo.controls;
    paginaDe.updateValueAndValidity();
    paginaAte.updateValueAndValidity();
  }
  private conteudo(): ConteudoAula {
    const { paginaDe, paginaAte, tarefaDe, tarefaAte, ...resto } =
      this.form.controls.conteudo.getRawValue();
    const [de, ate, deTarefa] = [numero(paginaDe), numero(paginaAte), numero(tarefaDe)];
    return {
      ...resto,
      paginas: ate === null ? null : { de: de!, ate },
      tarefaPaginas:
        deTarefa === null ? null : { de: deTarefa, ate: numero(tarefaAte) ?? deTarefa },
    };
  }

  private presencas(): PresencaEnviada[] {
    return this.form.controls.presencas.getRawValue().map((p) => ({
      alunoId: p.alunoId,
      situacao: p.situacao!,
      justificativa: p.justificativa,
    }));
  }

  protected async registrar(): Promise<void> {
    if (!conferir(this.form)) return;
    await this.executar(
      'frequencia.aula_salva',
      (t, d) =>
        this.servico.registrar(t, d, {
          presencas: this.presencas(),
          ...this.conteudo(),
        }),
      true,
    );
  }

  protected async gravarConteudo(): Promise<void> {
    if (!conferir(this.form.controls.conteudo)) return;
    await this.executar(
      'frequencia.conteudo_salvo',
      (t, d) => this.servico.gravarConteudo(t, d, this.conteudo()),
      true,
    );
  }

  protected async corrigir(): Promise<void> {
    if (!conferir(this.form)) return;
    await this.executar(
      this.aula()!.podeAprovar ? 'frequencia.corrigida' : 'frequencia.correcao_enviada',
      (t, d) =>
        this.servico.corrigir(t, d, this.presencas(), this.form.controls.motivo.getRawValue()),
    );
  }
  protected cancelarCorrecao(): void {
    this.preencher(this.aula()!);
  }
  /** Abre por cima da aula: a chamada que está sendo feita continua como estava. */
  protected abrirCronometro(): void {
    this.janela.open(JanelaCronometro, { width: '560px', maxWidth: '95vw' });
  }

  protected async justificar(a: PresencaAluno): Promise<void> {
    const ref = this.janela.open<JanelaJustificar, string, string>(JanelaJustificar, {
      data: a.nome,
      width: '520px',
      maxWidth: '95vw',
    });
    const texto = await firstValueFrom(ref.afterClosed());
    if (texto)
      await this.executar('frequencia.justificada', (t, d) =>
        this.servico.justificar(t, d, a.id, texto),
      );
  }

  protected async excluir(): Promise<void> {
    const ok = await this.confirmacao.perguntar({
      titulo: 'frequencia.excluir_titulo',
      texto: 'frequencia.excluir_texto',
      confirmar: 'frequencia.excluir',
    });
    if (ok) await this.executar('frequencia.excluida', (t, d) => this.servico.excluir(t, d));
  }

  protected recarregar(): void {
    this.pagina.reload();
  }

  private async executar(
    aviso: string,
    acao: (turmaId: number, data: string) => Promise<Aula>,
    gravaConteudo = false,
  ): Promise<void> {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    try {
      const aula = await acao(Number(this.turmaId()), this.data());
      if (gravaConteudo) this.form.controls.conteudo.markAsPristine();
      this.pagina.set(aula);
      this.avisos.sucesso(aviso);
      // Depois de salvar, o topo mostra a aula como dada.
      document.querySelector('main')?.scrollTo({ top: 0 });
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupado.set(false);
    }
  }

  private readonly conferencia = viewChild(ConferenciaTarefa);
  protected irParaTarefa(): void {
    const secao = document.getElementById('tarefa');
    secao?.focus({ preventScroll: true });
    secao?.scrollIntoView();
  }

  podeSair = () =>
    confirmarSaida(this.form, this.confirmacao, this.conferencia()?.mudou() ?? false);
}
