import {
  Component,
  computed,
  effect,
  inject,
  input,
  resource,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { FormArray, FormBuilder, FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { AvisosService } from '../../core/avisos.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { ConfirmacaoService } from '../../shared/confirmacao';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { DataLocalPipe } from '../../shared/formatos';
import { conferir, confirmarSaida } from '../../shared/formularios';
import { VerPdf } from '../gerador/ver-pdf';
import { AvaliacoesService } from './avaliacoes.service';
import { DivisaoPontos } from './divisao-pontos';
import { DadosJanelaAvaliacao, JanelaAvaliacao } from './janela-avaliacao';
import { JanelaRecuperacao } from './janela-recuperacao';
import {
  AlunoLancamento,
  AvaliacaoTurma,
  DadosAvaliacao,
  Lancamento,
  ParteDaDivisao,
  RecuperacaoEnviada,
  TOM_PROVA,
} from './modelos';
import { lerNota, NotaPipe, validaNota } from './nota';

const LARGURA = { width: '560px', maxWidth: '95vw' };

/** Notas de uma prova: um aluno por bloco, um campo por avaliação. Totais e situação vêm da API. */
@Component({
  imports: [
    CabecalhoPagina,
    DataLocalPipe,
    DivisaoPontos,
    Estado,
    Etiqueta,
    MatButtonModule,
    NotaPipe,
    ReactiveFormsModule,
    RouterLink,
    TranslocoDirective,
    VerPdf,
  ],
  templateUrl: './lancamento.html',
  styleUrl: './lancamento.scss',
})
export class LancamentoDeNotas {
  private readonly servico = inject(AvaliacoesService);
  private readonly avisos = inject(AvisosService);
  private readonly confirmacao = inject(ConfirmacaoService);
  private readonly janela = inject(MatDialog);
  private readonly fb = inject(FormBuilder);
  private readonly formato = new NotaPipe();
  readonly turmaId = input.required<string>();
  readonly prova = input.required<string>();

  protected readonly tons = TOM_PROVA;
  protected readonly ocupado = signal(false);
  protected readonly pagina = resource({
    params: () => ({ turmaId: this.turmaId(), prova: Number(this.prova()) }),
    loader: ({ params }) => this.servico.prova(params.turmaId, params.prova),
  });
  /** O formulário é refeito junto com os dados, para a tela nunca mostrar um sem o outro. */
  protected readonly dados = signal<Lancamento | undefined>(undefined);
  protected readonly form = this.fb.group({
    alunos: this.fb.array<FormArray<FormControl<string>>>([]),
  });
  private readonly chave = computed(() => `${this.turmaId()}/${this.prova()}`);

  constructor() {
    effect(() => {
      this.chave();
      const d = this.pagina.hasValue() ? this.pagina.value() : undefined;
      // Trocar o idioma da tela não pode refazer o formulário e apagar o que foi digitado.
      if (d) untracked(() => this.montar(d));
      this.dados.set(d);
    });
  }

  private montar(d: Lancamento): void {
    const { alunos } = this.form.controls;
    alunos.clear({ emitEvent: false });
    for (const a of d.alunos)
      alunos.push(
        this.fb.array(
          a.celulas.map((c, j) =>
            this.fb.nonNullable.control(
              c.valor === null ? '' : this.formato.transform(c.valor),
              validaNota(d.avaliacoes[j].maximo),
            ),
          ),
        ),
      );
    this.form.markAsPristine();
    this.form.markAsUntouched();
  }
  protected controle(aluno: number, avaliacao: number): FormControl<string> {
    return this.form.controls.alunos.at(aluno).at(avaliacao);
  }

  protected async salvar(): Promise<void> {
    if (!conferir(this.form)) return;
    const d = this.dados()!;
    const notas = d.alunos.flatMap((a, i) =>
      d.avaliacoes.flatMap((x, j) => {
        const anterior = a.celulas[j].valor;
        const valor = lerNota(this.controle(i, j).value)!;
        return valor === anterior
          ? []
          : [{ avaliacaoId: x.id, criterio: x.criterio, alunoId: a.id, anterior, valor }];
      }),
    );
    if (!notas.length) return this.avisos.sucesso('notas.nada_mudou');
    await this.executar('notas.salvas', (t, p) => this.servico.lancar(t, p, notas));
  }

  protected async dividir(partes: ParteDaDivisao[]): Promise<void> {
    if (this.salvas())
      await this.executar('notas.divisao_salva', (t, p) => this.servico.dividir(t, p, partes));
  }

  protected async recuperar(a: AlunoLancamento): Promise<void> {
    if (!this.salvas()) return;
    const ref = this.janela.open<JanelaRecuperacao, AlunoLancamento, RecuperacaoEnviada>(
      JanelaRecuperacao,
      { data: a, ...LARGURA },
    );
    const e = await firstValueFrom(ref.afterClosed());
    if (e)
      await this.executar('notas.recuperacao_salva', (t, p) => this.servico.recuperar(t, p, e));
  }
  protected async desfazer(a: AlunoLancamento, x: AvaliacaoTurma): Promise<void> {
    if (!this.salvas()) return;
    const ok = await this.confirmacao.perguntar({
      titulo: 'notas.desfazer_titulo',
      texto: 'notas.desfazer_texto',
      confirmar: 'notas.desfazer',
      dados: { nome: a.nome, avaliacao: x.nome },
    });
    if (ok)
      await this.executar('notas.desfeita', (t, p) =>
        this.servico.desfazerRecuperacao(t, p, x.id!, a.id),
      );
  }

  protected async avaliacao(x?: AvaliacaoTurma): Promise<void> {
    if (!this.salvas()) return;
    const ref = this.janela.open<JanelaAvaliacao, DadosJanelaAvaliacao, DadosAvaliacao>(
      JanelaAvaliacao,
      { data: { criterios: this.dados()!.criterios, avaliacao: x }, ...LARGURA },
    );
    const e = await firstValueFrom(ref.afterClosed());
    if (e)
      await this.executar('notas.avaliacao_salva', (t, p) =>
        x?.id
          ? this.servico.editarAvaliacao(t, p, x.id, e)
          : this.servico.criarAvaliacao(t, p, e, !!x),
      );
  }
  protected async excluir(x: AvaliacaoTurma): Promise<void> {
    if (!this.salvas()) return;
    const ok = await this.confirmacao.perguntar({
      titulo: 'notas.excluir_titulo',
      texto: 'notas.excluir_texto',
      confirmar: 'notas.excluir',
      dados: { nome: x.nome },
    });
    if (ok)
      await this.executar('notas.excluida', (t, p) => this.servico.excluirAvaliacao(t, p, x.id!));
  }

  /** As outras ações recarregam a tela: antes, a pessoa salva o que digitou. */
  private salvas(): boolean {
    if (this.form.dirty) this.avisos.sucesso('notas.salve_antes');
    return !this.form.dirty && !this.ocupado();
  }

  private async executar(
    aviso: string,
    acao: (turmaId: string, prova: number) => Promise<Lancamento>,
  ): Promise<void> {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    try {
      this.pagina.set(await acao(this.turmaId(), Number(this.prova())));
      this.form.markAsPristine();
      this.avisos.sucesso(aviso);
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupado.set(false);
    }
  }

  private readonly divisao = viewChild(DivisaoPontos);
  podeSair = () => {
    const divisao = this.divisao()?.form;
    return confirmarSaida(divisao?.dirty ? divisao : this.form, this.confirmacao);
  };
}
