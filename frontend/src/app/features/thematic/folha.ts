import { SessaoService } from '../../core/sessao.service';
import {
  Component,
  computed,
  effect,
  inject,
  input,
  resource,
  signal,
  untracked,
} from '@angular/core';
import { FormArray, FormBuilder, FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { paraErroApi } from '../../core/erros';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { ConfirmacaoService } from '../../shared/confirmacao';
import { Estado } from '../../shared/estado';
import { DataLocalPipe, hojeIso } from '../../shared/formatos';
import { conferir, confirmarSaida } from '../../shared/formularios';
import { lerNota, NotaPipe, validaNota } from '../avaliacoes/nota';
import { abrirThematic } from './lista-thematic';
import { CRITERIOS_THEMATIC, FolhaThematic, maximoPorCriterio, somar } from './modelos';
import { ThematicService } from './thematic.service';

/** Notas de uma Thematic Class: quatro critérios por aluno. A soma vai sozinha para o boletim. */
@Component({
  imports: [
    CabecalhoPagina,
    DataLocalPipe,
    Estado,
    MatButtonModule,
    NotaPipe,
    ReactiveFormsModule,
    RouterLink,
    TranslocoDirective,
  ],
  templateUrl: './folha.html',
  styleUrl: '../avaliacoes/lancamento.scss',
  styles: `
    .pontuou {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px 16px;
      padding: 12px 16px;
      border-left: 4px solid var(--sucesso);
      border-radius: 8px;
      background: var(--realce);
    }
    .pontuou p {
      flex: 1 1 260px;
      margin: 0;
    }
  `,
})
export class PaginaFolha {
  private readonly servico = inject(ThematicService);
  private readonly avisos = inject(AvisosService);
  private readonly confirmacao = inject(ConfirmacaoService);
  private readonly janela = inject(MatDialog);
  private readonly fb = inject(FormBuilder);
  private readonly formato = new NotaPipe();

  protected readonly podeVerChampions = inject(SessaoService).pode('champions:ver');

  /** Do endereço. */
  readonly id = input.required<string>();
  protected readonly criterios = CRITERIOS_THEMATIC;
  protected readonly ocupado = signal(false);
  protected readonly pagina = resource({
    params: () => Number(this.id()),
    loader: ({ params }) => this.servico.folha(params),
  });
  /** O formulário é refeito junto com os dados, para a tela nunca mostrar um sem o outro. */
  protected readonly dados = signal<FolhaThematic | undefined>(undefined);
  protected readonly form = this.fb.group({
    alunos: this.fb.array<FormArray<FormControl<string>>>([]),
  });
  /** Alunos com algum critério preenchido e outro em branco. */
  protected readonly faltam = signal<number[]>([]);
  protected readonly maximo = computed(() => maximoPorCriterio(this.dados()?.pontos ?? 0));
  protected readonly naoExiste = computed(
    () => !!this.pagina.error() && paraErroApi(this.pagina.error()).problema.status === 404,
  );
  protected readonly comMedia = computed(() => {
    const d = this.dados();
    return (d?.unidades ?? [])
      .filter((x) => x.jaTemNota && d!.thematic.provas.includes(x.prova))
      .map((x) => x.prova);
  });
  /** Por que ainda não dá para lançar. */
  protected readonly motivo = computed(() => {
    const x = this.dados()?.thematic;
    if (!x || x.podeLancar) return null;
    if (!x.temNota) return 'sem_nota';
    if (!x.provas.length) return 'escolha_unidade';
    return x.data > hojeIso() ? 'ainda_nao' : null;
  });

  constructor() {
    effect(() => {
      const d = this.pagina.hasValue() ? this.pagina.value() : undefined;
      if (d) untracked(() => this.montar(d));
      this.dados.set(d);
    });
  }

  private montar(d: FolhaThematic): void {
    const { alunos } = this.form.controls;
    const maximo = maximoPorCriterio(d.pontos ?? 0);
    alunos.clear({ emitEvent: false });
    for (const a of d.alunos)
      alunos.push(
        this.fb.array(
          CRITERIOS_THEMATIC.map((_, j) =>
            this.fb.nonNullable.control(
              a.valores ? this.formato.transform(a.valores[j]) : '',
              validaNota(maximo),
            ),
          ),
        ),
      );
    this.faltam.set([]);
    this.form.markAsPristine();
    this.form.markAsUntouched();
  }
  protected controle(aluno: number, criterio: number): FormControl<string> {
    return this.form.controls.alunos.at(aluno).at(criterio);
  }
  private valores(aluno: number): (number | null)[] {
    return this.form.controls.alunos.at(aluno).controls.map((c) => lerNota(c.value) ?? null);
  }
  /** Soma enquanto a pessoa digita. */
  protected total(aluno: number): number | null {
    const dadas = this.valores(aluno).filter((v) => v !== null);
    return dadas.length ? somar(dadas, this.dados()!.pontos!) : null;
  }

  protected async salvar(): Promise<void> {
    if (this.ocupado() || !conferir(this.form)) return;
    const d = this.dados()!;
    const linhas = d.alunos.map((_, i) => this.valores(i));
    const incompletas = linhas.flatMap((l, i) => {
      const dadas = l.filter((v) => v !== null).length;
      return dadas && dadas < l.length ? [i] : [];
    });
    this.faltam.set(incompletas);
    if (incompletas.length) return;
    const notas = d.alunos.flatMap((a, i) => {
      const valores = linhas[i].includes(null) ? null : (linhas[i] as number[]);
      return String(valores) === String(a.valores)
        ? []
        : [{ alunoId: a.id, anterior: a.valores, valores }];
    });
    if (!notas.length) return this.avisos.sucesso('notas.nada_mudou');
    this.ocupado.set(true);
    try {
      const nova = await this.servico.lancar(d.thematic.id, notas);
      this.pagina.set(nova);
      this.form.markAsPristine();
      const n = nova.champions.total;
      if (n) this.avisos.sucesso('thematic.salvas_e_pontos', { turma: d.thematic.turma, n });
      else this.avisos.sucesso('thematic.notas_salvas');
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupado.set(false);
    }
  }

  protected async editar(): Promise<void> {
    if (this.form.dirty) return this.avisos.sucesso('notas.salve_antes');
    const { thematic, unidades } = this.dados()!;
    if (await abrirThematic(this.janela, { atual: thematic, unidades })) this.pagina.reload();
  }

  podeSair = () => confirmarSaida(this.form, this.confirmacao);
}
