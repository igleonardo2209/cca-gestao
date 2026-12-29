import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input, output, resource, signal, Type } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslocoDirective } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { AvisosService } from '../../core/avisos.service';
import { Avatar } from '../../shared/avatar';
import { ConfirmacaoService } from '../../shared/confirmacao';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { DataLocalPipe, hojeIso, simplificar } from '../../shared/formatos';
import { DataAulaPipe } from '../frequencia/data-aula';
import { TOM_PRESENCA } from '../frequencia/modelos';
import { DadosJanelaReposicao, JanelaReposicao } from './janela-reposicao';
import { DadosJanelaResultado, JanelaResultado } from './janela-resultado';
import { Falta, PainelReposicoes, Reposicao, TOM_REPOSICAO } from './modelos';
import { ReposicoesService } from './reposicoes.service';

const PAGINA = 20;

/** Marcadas, faltas a repor e já realizadas: de toda a escola ou, com `alunoId`, de um aluno. */
@Component({
  selector: 'cca-lista-reposicoes',
  imports: [
    Avatar,
    DataAulaPipe,
    DataLocalPipe,
    Estado,
    Etiqueta,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    NgTemplateOutlet,
    TranslocoDirective,
  ],
  templateUrl: './lista-reposicoes.html',
  styles: `
    :host {
      display: grid;
      gap: 20px;
    }
    .pessoa > span {
      min-width: 0;
      overflow-wrap: anywhere;
    }
    .pessoa > span > span {
      display: block;
    }
  `,
})
export class ListaReposicoes {
  private readonly servico = inject(ReposicoesService);
  private readonly avisos = inject(AvisosService);
  private readonly confirmacao = inject(ConfirmacaoService);
  private readonly janela = inject(MatDialog);

  readonly alunoId = input<number | null>(null);
  /** Tudo em um cartão só, que some quando o aluno não tem falta nem reposição. */
  readonly noPerfil = input(false);
  readonly mudou = output();

  protected readonly tom = (r: Reposicao) => TOM_REPOSICAO[r.situacao];
  protected readonly tonsPresenca = TOM_PRESENCA;
  protected readonly hoje = hojeIso();
  protected readonly pagina = PAGINA;
  protected readonly limiteFaltas = signal(PAGINA);
  protected readonly limitePassadas = signal(PAGINA);
  protected readonly busca = signal('');
  protected readonly turma = signal('');
  protected readonly ocupado = signal(false);

  protected readonly lista = resource({
    params: () => ({ aluno: this.alunoId() }),
    loader: ({ params }) => this.servico.listar(params.aluno),
  });
  protected readonly dados = computed(() =>
    this.lista.hasValue() ? this.lista.value() : undefined,
  );
  protected readonly turmas = computed(() =>
    [...new Set(this.dados()?.faltas.map((f) => f.turma))].sort((x, y) => x.localeCompare(y)),
  );
  protected readonly filtradas = computed(() => {
    const busca = simplificar(this.busca().trim());
    return (this.dados()?.faltas ?? []).filter(
      (f) => (!this.turma() || f.turma === this.turma()) && simplificar(f.aluno).includes(busca),
    );
  });

  protected readonly chave = (f: Falta) => `${f.alunoId} ${f.turmaId} ${f.dataFalta}`;
  protected readonly nomeDaAcao = (acao: string, aluno: string, data: string) =>
    `${acao}: ${aluno}, ${data}`;

  protected marcar(falta: Falta): Promise<void> {
    return this.abrir<DadosJanelaReposicao>(JanelaReposicao, 'reposicoes.salva', {
      falta,
      professores: this.dados()!.professores,
      gravar: (e) => this.servico.marcar(this.alunoId(), falta, e),
    });
  }
  protected remarcar(r: Reposicao): Promise<void> {
    const { professores } = this.dados()!;
    return this.abrir<DadosJanelaReposicao>(JanelaReposicao, 'reposicoes.remarcada', {
      falta: r,
      atual: r,
      // Quem já ia dar a aula continua na lista, mesmo que a pessoa não possa escolher outros.
      professores: professores.some((p) => p.id === r.professorId)
        ? professores
        : [...professores, { id: r.professorId, nome: r.professor, idiomas: [r.idioma] }],
      gravar: (e) => this.servico.remarcar(this.alunoId(), r.id, e),
    });
  }
  protected confirmar(reposicao: Reposicao): Promise<void> {
    return this.abrir<DadosJanelaResultado>(JanelaResultado, 'reposicoes.resultado_salvo', {
      reposicao,
      gravar: (e) => this.servico.confirmar(this.alunoId(), reposicao.id, e),
    });
  }

  protected async cancelar(r: Reposicao): Promise<void> {
    const ok = await this.confirmacao.perguntar({
      titulo: 'reposicoes.cancelar_titulo',
      texto: 'reposicoes.cancelar_texto',
      confirmar: 'reposicoes.cancelar',
      dados: { nome: r.aluno },
    });
    if (!ok) return;
    this.ocupado.set(true);
    try {
      this.atualizar(await this.servico.cancelar(this.alunoId(), r.id), 'reposicoes.cancelada');
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupado.set(false);
    }
  }

  private async abrir<D>(janela: Type<unknown>, aviso: string, data: D): Promise<void> {
    const ref = this.janela.open<unknown, D, PainelReposicoes>(janela, {
      data,
      width: '520px',
      maxWidth: '95vw',
      disableClose: true,
    });
    const novos = await firstValueFrom(ref.afterClosed());
    if (novos) this.atualizar(novos, aviso);
  }
  private atualizar(novos: PainelReposicoes, aviso: string): void {
    this.lista.set(novos);
    this.avisos.sucesso(aviso);
    this.mudou.emit();
  }
}
