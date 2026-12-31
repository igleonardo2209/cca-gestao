import { Component, computed, effect, inject, input, resource, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { SessaoService } from '../../core/sessao.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Campo } from '../../shared/campo';
import { ConfirmacaoService } from '../../shared/confirmacao';
import { Estado } from '../../shared/estado';
import { conferir, confirmarSaida, TEXTO } from '../../shared/formularios';
import { grupoHorario, HorariosPipe, ListaHorarios } from '../../shared/horarios';
import { AnoLetivoService } from '../ano-letivo/ano-letivo.service';
import { EquipeService } from '../equipe/equipe.service';
import { LivrosService } from '../materiais/livros.service';
import { CampoEmoji } from './campo-emoji';
import { CampoNome } from './campo-nome';
import { ConflitosService } from './conflitos';
import { mesmoEmoji } from './emoji';
import { DadosTurma } from './modelos';
import { Pais, paisesLivres } from './paises';
import { TurmasService } from './turmas.service';

@Component({
  imports: [
    CabecalhoPagina,
    Campo,
    CampoEmoji,
    CampoNome,
    Estado,
    HorariosPipe,
    ListaHorarios,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    ReactiveFormsModule,
    RouterLink,
    TranslocoDirective,
  ],
  templateUrl: './turma-form.html',
})
export class TurmaForm {
  private readonly servico = inject(TurmasService);
  private readonly livrosServico = inject(LivrosService);
  private readonly equipe = inject(EquipeService);
  private readonly anosServico = inject(AnoLetivoService);
  private readonly conflitos = inject(ConflitosService);
  private readonly avisos = inject(AvisosService);
  private readonly confirmacao = inject(ConfirmacaoService);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  protected readonly sessao = inject(SessaoService);
  private readonly vagasPadrao = this.sessao.atual()?.parametros.vagasPadrao || null;
  readonly id = input<string>();

  private readonly este = new Date().getFullYear();
  private sugerida = '';
  protected readonly salvando = signal(false);
  protected readonly pagina = resource({
    params: () => this.id() ?? 'nova',
    loader: async ({ params }) => {
      const [livros, professores, anos, turma, turmas] = await Promise.all([
        this.livrosServico.listar(),
        this.equipe.listar('professores'),
        this.anosServico.listar(),
        params === 'nova' ? null : this.servico.obter(Number(params)),
        params === 'nova' ? this.servico.listar() : [],
      ]);
      const emojis = turmas.filter((t) => t.situacao === 'ATIVA').map((t) => t.emoji);
      return { livros, professores, anos, turma, paises: paisesLivres(turmas), emojis };
    },
  });
  protected readonly dados = computed(() =>
    this.pagina.hasValue() ? this.pagina.value() : undefined,
  );
  protected readonly form = this.fb.group({
    nome: this.fb.nonNullable.control('', TEXTO),
    emoji: this.fb.nonNullable.control(''),
    idioma: this.fb.nonNullable.control('', Validators.required),
    livroId: this.fb.control<number | null>(null, Validators.required),
    professorId: this.fb.control<number | null>(null, Validators.required),
    ano: this.fb.nonNullable.control(this.este, Validators.required),
    capacidade: this.fb.control<number | null>(this.vagasPadrao, [
      Validators.required,
      Validators.min(1),
      Validators.max(100),
      Validators.pattern(/^\d+$/),
    ]),
    horarios: this.fb.array([grupoHorario(this.fb)], Validators.required),
  });
  private readonly valores = toSignal(this.form.valueChanges, { initialValue: this.form.value });
  /** Livro e idioma não mudam depois que a turma teve alunos: as notas seguem o livro. */
  protected readonly presa = computed(() => !!this.dados()?.turma?.alunos.length);
  private readonly idioma = computed(() => this.valores().idioma ?? this.dados()?.turma?.idioma);
  protected readonly idiomas = computed(() => [
    ...new Set(this.dados()?.livros.map((l) => l.idioma)),
  ]);
  protected readonly livros = computed(
    () =>
      this.dados()?.livros.filter(
        (l) =>
          l.idioma === this.idioma() && (l.disponivel || l.id === this.dados()?.turma?.livroId),
      ) ?? [],
  );
  protected readonly professores = computed(
    () =>
      this.dados()?.professores.filter((p) => p.ativo && p.idiomas.includes(this.idioma() ?? '')) ??
      [],
  );
  protected readonly professor = computed(() =>
    this.professores().find((p) => p.id === this.valores().professorId),
  );
  protected readonly semAvaliacao = computed(() => {
    const l = this.livros().find((x) => x.id === this.valores().livroId);
    return !!l && !l.ativo;
  });
  protected readonly anos = computed(() =>
    [
      ...new Set([
        ...(this.dados()?.turma ? [this.dados()!.turma!.ano] : []),
        ...(this.dados()?.anos ?? []).map((a) => a.ano).filter((a) => a >= this.este),
      ]),
    ].sort(),
  );

  constructor() {
    // O ano de hoje pode ainda não estar cadastrado: começa no primeiro que existe.
    effect(() => {
      const anos = this.anos();
      const c = this.form.controls.ano;
      if (anos.length && !anos.includes(c.value)) c.setValue(anos[0]);
    });
    effect(() => {
      const t = this.dados()?.turma;
      if (!t) return;
      this.form.controls.horarios.clear();
      this.form.patchValue({ ...t, horarios: [] });
      for (const h of t.horarios) this.form.controls.horarios.push(grupoHorario(this.fb, h));
      if (this.presa()) {
        this.form.controls.idioma.disable();
        this.form.controls.livroId.disable();
      }
      this.form.markAsPristine();
    });
  }

  /** A bandeira acompanha o país, sem trocar um emoji que a pessoa escolheu nem repetir o de outra turma. */
  protected porBandeira(p: Pais): void {
    const c = this.form.controls.emoji;
    if (c.value && c.value !== this.sugerida) return;
    const livre = !this.dados()?.emojis.some((e) => mesmoEmoji(e, p.bandeira));
    this.sugerida = livre ? p.bandeira : '';
    c.setValue(this.sugerida);
  }

  protected trocarIdioma(): void {
    this.form.patchValue({ livroId: null, professorId: null });
  }

  protected async salvar(): Promise<void> {
    if (this.salvando() || !conferir(this.form)) return;
    const envio = this.form.getRawValue() as DadosTurma;
    const atual = this.dados()?.turma;
    this.salvando.set(true);
    const t = await this.conflitos.tentar((autorizar) =>
      atual
        ? this.servico.gravar(atual.id, envio, autorizar)
        : this.servico.criar(envio, autorizar),
    );
    this.salvando.set(false);
    if (!t) return;
    this.form.markAsPristine();
    this.avisos.sucesso('turmas.salva', { codigo: t.codigo });
    await this.router.navigate(['/turmas', t.id], { replaceUrl: true });
  }

  podeSair = () => confirmarSaida(this.form, this.confirmacao);
}
