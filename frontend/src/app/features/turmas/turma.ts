import { Avatar } from '../../shared/avatar';
import { Component, computed, inject, input, resource, signal } from '@angular/core';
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
import { ConfirmacaoService, Pergunta } from '../../shared/confirmacao';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { DataLocalPipe } from '../../shared/formatos';
import { HorariosPipe } from '../../shared/horarios';
import { LinhaDoTempo } from '../../shared/linha-do-tempo';
import { AndamentoTurma } from '../andamento/andamento-turma';
import { TarefasTurma } from '../frequencia/tarefas-turma';
import { ThematicTurma } from '../thematic/thematic-turma';
import { ConflitosService } from './conflitos';
import { JanelaInicio, JanelaSubstituicao, JanelaTransferir } from './janelas';
import { AlunoDaTurma, Substituicao, Turma } from './modelos';
import { TurmasService } from './turmas.service';
import { ListaRisco } from '../painel/lista-risco';

@Component({
  imports: [
    Avatar,
    AndamentoTurma,
    ListaRisco,
    CabecalhoPagina,
    DataLocalPipe,
    Estado,
    Etiqueta,
    HorariosPipe,
    LinhaDoTempo,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    RouterLink,
    TarefasTurma,
    ThematicTurma,
    TranslocoDirective,
  ],
  templateUrl: './turma.html',
  styles: `
    .incluir {
      display: flex;
      flex-wrap: wrap;
      gap: 8px 12px;
      align-items: center;
    }
    .incluir mat-form-field {
      flex: 1 1 260px;
      max-width: 460px;
    }
  `,
})
export class FichaTurma {
  private readonly servico = inject(TurmasService);
  private readonly conflitos = inject(ConflitosService);
  private readonly avisos = inject(AvisosService);
  private readonly confirmacao = inject(ConfirmacaoService);
  private readonly janela = inject(MatDialog);
  private readonly permissao = inject(SessaoService).pode('turmas:editar');
  readonly id = input.required<string>();
  protected readonly ocupado = signal(false);

  protected readonly pagina = resource({
    params: () => Number(this.id()),
    loader: async ({ params }) => {
      const turma = await this.servico.obter(params);
      const buscar = this.permissao && turma.situacao === 'ATIVA';
      return { turma, candidatos: buscar ? await this.servico.candidatos(params) : [] };
    },
  });
  protected readonly dados = computed(() =>
    this.pagina.hasValue() ? this.pagina.value() : undefined,
  );
  private readonly turma = computed(() => this.dados()?.turma);
  protected readonly podeFrequencia = inject(SessaoService).pode('frequencia:ver');
  protected readonly podeThematic = inject(SessaoService).pode('thematic:ver');
  protected readonly podeMural = inject(SessaoService).pode('mural:ver');
  protected readonly podeEditar = computed(
    () => this.permissao && this.turma()?.situacao === 'ATIVA',
  );
  protected readonly atuais = computed(() => this.turma()?.alunos.filter((a) => !a.fim) ?? []);
  protected readonly antigos = computed(() => this.turma()?.alunos.filter((a) => a.fim) ?? []);

  protected async incluir(alunoId: number): Promise<void> {
    if (!alunoId) return;
    await this.executar('turmas.aluno_incluido', (id) =>
      this.conflitos.tentar((autorizar) => this.servico.incluirAluno(id, alunoId, autorizar)),
    );
  }

  protected async retirar(a: AlunoDaTurma): Promise<void> {
    await this.confirmar(
      {
        titulo: 'turmas.retirar_titulo',
        texto: 'turmas.retirar_texto',
        confirmar: 'turmas.retirar',
        dados: { nome: a.nome },
      },
      'turmas.aluno_retirado',
      (id) => this.servico.retirarAluno(id, a.id),
    );
  }

  protected async encerrar(): Promise<void> {
    await this.confirmar(
      {
        titulo: 'turmas.encerrar_titulo',
        texto: 'turmas.encerrar_texto',
        confirmar: 'turmas.encerrar',
        dados: { nome: this.turma()!.nome },
      },
      'turmas.encerrada_aviso',
      (id) => this.servico.encerrar(id),
    );
  }

  protected async removerSubstituicao(s: Substituicao): Promise<void> {
    await this.confirmar(
      {
        titulo: 'substituicoes.remover_titulo',
        texto: 'substituicoes.remover_texto',
        confirmar: 'ausencias.remover',
        dados: { nome: s.substituto },
      },
      'substituicoes.removida',
      (id) => this.servico.removerSubstituicao(id, s.id),
    );
  }

  protected transferir(aluno: AlunoDaTurma): Promise<void> {
    return this.abrir(JanelaTransferir, { turma: this.turma()!, aluno }, 'turmas.transferido');
  }
  protected unidadeInicial(aluno: AlunoDaTurma): Promise<void> {
    return this.abrir(JanelaInicio, { turma: this.turma()!, aluno }, 'turmas.unidade_salva');
  }
  protected substituir(): Promise<void> {
    return this.abrir(JanelaSubstituicao, this.turma()!, 'substituicoes.salva');
  }

  private async abrir(
    tipo: typeof JanelaTransferir | typeof JanelaSubstituicao | typeof JanelaInicio,
    data: unknown,
    aviso: string,
  ): Promise<void> {
    const ref = this.janela.open<unknown, unknown, Turma>(tipo, {
      data,
      width: '560px',
      maxWidth: '95vw',
    });
    if (await firstValueFrom(ref.afterClosed())) this.atualizar(aviso);
  }

  private async confirmar(
    pergunta: Pergunta,
    aviso: string,
    acao: (id: number) => Promise<Turma>,
  ): Promise<void> {
    if (await this.confirmacao.perguntar(pergunta)) await this.executar(aviso, acao);
  }

  private async executar(
    aviso: string,
    acao: (id: number) => Promise<Turma | null>,
  ): Promise<void> {
    this.ocupado.set(true);
    try {
      if (await acao(Number(this.id()))) this.atualizar(aviso);
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupado.set(false);
    }
  }

  /** Recarrega sem voltar ao "Carregando": também muda quem pode entrar na turma. */
  private atualizar(aviso: string): void {
    this.avisos.sucesso(aviso);
    this.pagina.reload();
  }
}
