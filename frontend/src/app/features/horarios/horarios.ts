import { Component, computed, inject, input, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { SessaoService } from '../../core/sessao.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Estado } from '../../shared/estado';
import { DIAS } from '../../shared/modelos-pessoa';
import { AlunosService } from '../alunos/alunos.service';
import { TurmasService } from '../turmas/turmas.service';
import { blocosDoDia, limites } from './grade';

/** Grade semanal. Os filtros ficam no endereço, então dá para abrir já no professor ou no aluno. */
@Component({
  imports: [
    CabecalhoPagina,
    Estado,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    RouterLink,
    TranslocoDirective,
  ],
  templateUrl: './horarios.html',
  styleUrl: './horarios.scss',
})
export class Horarios {
  private readonly servico = inject(TurmasService);
  private readonly alunosServico = inject(AlunosService);
  private readonly router = inject(Router);
  protected readonly sessao = inject(SessaoService);
  protected readonly geral = this.sessao.alcancaTodos('horarios:ver');

  readonly ano = input<string>();
  readonly idioma = input<string>();
  readonly professor = input<string>();
  readonly turma = input<string>();
  readonly aluno = input<string>();

  protected readonly pagina = resource({
    loader: async () => {
      const [turmas, alunos] = await Promise.all([
        this.servico.listar(),
        this.alunosServico.listar(),
      ]);
      return { turmas: turmas.filter((t) => t.situacao === 'ATIVA'), alunos };
    },
  });
  private readonly todas = computed(() =>
    this.pagina.hasValue() ? this.pagina.value().turmas : [],
  );
  protected readonly anos = computed(() => [...new Set(this.todas().map((t) => t.ano))].sort());
  protected readonly anoAtual = computed(() => {
    const este = new Date().getFullYear();
    return Number(this.ano()) || (this.anos().includes(este) ? este : (this.anos()[0] ?? este));
  });
  private readonly doAno = computed(() => this.todas().filter((t) => t.ano === this.anoAtual()));
  protected readonly idiomas = computed(() => [...new Set(this.todas().map((t) => t.idioma))]);
  protected readonly professores = computed(() =>
    [...new Map(this.doAno().map((t) => [t.professorId, t.professor]))].sort((a, b) =>
      a[1].localeCompare(b[1]),
    ),
  );
  protected readonly turmas = this.doAno;
  protected readonly alunos = computed(() => {
    const comTurma = new Set(this.doAno().flatMap((t) => t.alunoIds));
    return (this.pagina.hasValue() ? this.pagina.value().alunos : []).filter((a) =>
      comTurma.has(a.id),
    );
  });
  protected readonly filtradas = computed(() =>
    this.doAno().filter(
      (t) =>
        (!this.idioma() || t.idioma === this.idioma()) &&
        (!this.professor() || t.professorId === Number(this.professor())) &&
        (!this.turma() || t.id === Number(this.turma())) &&
        (!this.aluno() || t.alunoIds.includes(Number(this.aluno()))),
    ),
  );
  private readonly limites = computed(() => limites(this.filtradas().flatMap((t) => t.horarios)));
  protected readonly horas = computed(() => {
    const [de, ate] = this.limites();
    return Array.from({ length: ate - de }, (_, i) => `${String(de + i).padStart(2, '0')}:00`);
  });
  protected readonly dias = computed(() =>
    DIAS.map((dia) => ({ dia, blocos: blocosDoDia(this.filtradas(), dia, this.limites()[0]) })),
  );

  protected filtrar(campo: string, valor: string): void {
    // Trocar de ano limpa o resto: professores, turmas e alunos são outros.
    const extra = campo === 'ano' ? { professor: null, turma: null, aluno: null } : {};
    void this.router.navigate([], {
      queryParams: { ...extra, [campo]: valor || null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
}
