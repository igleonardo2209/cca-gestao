import { FotoPerfil } from '../../shared/foto-perfil';
import { Component, computed, inject, input, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { AvisosService } from '../../core/avisos.service';
import { SessaoService } from '../../core/sessao.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { ConfirmacaoService } from '../../shared/confirmacao';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { DataLocalPipe, idade, MascaraPipe } from '../../shared/formatos';
import { TOM_RESULTADO } from '../ano-letivo/modelos';
import { NotaPipe } from '../avaliacoes/nota';
import { PercentualPipe } from '../frequencia/percentual';
import { IdasAluno } from '../clube/idas-aluno';
import { ListaReposicoes } from '../reposicoes/lista-reposicoes';
import { HorariosPipe } from '../../shared/horarios';
import { LinhaDoTempo } from '../../shared/linha-do-tempo';
import { enderecoTexto } from '../../shared/modelos-pessoa';
import { ContratosAluno } from '../matriculas/contratos-aluno';
import { LivrosDoAluno } from '../proximo-livro/livros-do-aluno';
import { LivrosService } from '../materiais/livros.service';
import { ConflitosService } from '../turmas/conflitos';
import { MedidaCartao } from '../turmas/medida-cartao';
import { TurmaResumo } from '../turmas/modelos';
import { tomDoIdioma } from '../turmas/tom-idioma';
import { TurmasService } from '../turmas/turmas.service';
import { ListaAnotacoes } from './anotacoes';
import { AlunosService } from './alunos.service';
import { DadosJanelaIdioma, JanelaIdioma } from './janela-idioma';
import { Aluno, Percurso, SituacaoAluno, TOM_SITUACAO } from './modelos';
import { AutorizacaoDeImagem } from './autorizacao-imagem';
import { ListaRisco } from '../painel/lista-risco';

@Component({
  imports: [
    AutorizacaoDeImagem,
    FotoPerfil,
    ListaAnotacoes,
    ContratosAluno,
    LivrosDoAluno,
    IdasAluno,
    ListaReposicoes,
    ListaRisco,
    CabecalhoPagina,
    DataLocalPipe,
    Estado,
    Etiqueta,
    HorariosPipe,
    PercentualPipe,
    LinhaDoTempo,
    MascaraPipe,
    MedidaCartao,
    NotaPipe,
    MatButtonModule,
    RouterLink,
    TranslocoDirective,
  ],
  templateUrl: './aluno.html',
  styleUrl: './aluno.scss',
})
export class FichaAluno {
  private readonly servico = inject(AlunosService);
  private readonly livros = inject(LivrosService);
  private readonly turmasServico = inject(TurmasService);
  private readonly conflitos = inject(ConflitosService);
  private readonly avisos = inject(AvisosService);
  private readonly confirmacao = inject(ConfirmacaoService);
  private readonly janela = inject(MatDialog);
  readonly id = input.required<string>();

  protected readonly podeEditar = inject(SessaoService).pode('alunos:editar');
  protected readonly podeClube = inject(SessaoService).pode('clube:ver');
  protected readonly podeFrequencia = inject(SessaoService).pode('frequencia:ver');
  protected readonly podeAnotacoes = inject(SessaoService).pode('anotacoes:ver');
  protected readonly podeMatriculas = inject(SessaoService).pode('matriculas:ver');
  protected readonly podeLivros = inject(SessaoService).pode('matriculas:editar');
  protected readonly podeDocumentos = inject(SessaoService).pode('documentos:ver');
  protected readonly tom = TOM_SITUACAO;
  protected readonly tomDoIdioma = tomDoIdioma;
  protected readonly tomResultado = TOM_RESULTADO;
  protected readonly enderecoTexto = enderecoTexto;
  protected readonly idade = idade;
  protected readonly ocupado = signal(false);

  protected readonly pagina = resource({
    params: () => Number(this.id()),
    loader: async ({ params }) => {
      const [aluno, livros, idiomas, turmas] = await Promise.all([
        this.servico.obter(params),
        this.livros.listar(),
        this.livros.idiomas(),
        this.turmasServico.listar(),
      ]);
      return { aluno, livros, idiomas, turmas };
    },
  });
  protected readonly dados = computed(() =>
    this.pagina.hasValue() ? this.pagina.value() : undefined,
  );

  protected livro(id: number) {
    return this.dados()?.livros.find((l) => l.id === id);
  }

  protected frequencia(idioma: string) {
    return this.dados()?.aluno.frequencia.find(
      (f) => f.idioma === idioma && f.presencas + f.faltas + f.justificadas > 0,
    );
  }
  protected notas(chave: string) {
    return this.dados()?.aluno.notas.find((n) => n.chave === chave);
  }
  protected tarefas(chave: string) {
    const r = this.notas(chave)?.tarefas;
    return r && { ...r, total: r.feitas + r.parte + r.naoFeitas };
  }
  protected turmaAtual(idioma: string) {
    return this.dados()?.aluno.turmas.find((x) => !x.fim && x.idioma === idioma);
  }
  protected readonly livrosFeitos = computed(
    () => this.dados()?.aluno.notas.filter((n) => n.fechado) ?? [],
  );
  protected readonly anteriores = computed(
    () => this.dados()?.aluno.turmas.filter((x) => x.fim) ?? [],
  );
  /** Turmas do mesmo livro, com vaga: é o que se sugere depois do nivelamento. */
  protected sugeridas(p: Percurso): TurmaResumo[] {
    return (
      this.dados()?.turmas.filter(
        (x) => x.situacao === 'ATIVA' && x.livroId === p.livroId && x.vagas > 0,
      ) ?? []
    );
  }

  protected async incluirEm(turma: TurmaResumo): Promise<void> {
    this.ocupado.set(true);
    const id = this.dados()!.aluno.id;
    const ok = await this.conflitos.tentar((autorizar) =>
      this.turmasServico.incluirAluno(turma.id, id, autorizar),
    );
    if (ok) await this.executar(() => this.servico.obter(id));
    this.ocupado.set(false);
  }

  protected async mudarSituacao(situacao: SituacaoAluno): Promise<void> {
    const a = this.dados()!.aluno;
    const chave = { ATIVO: 'reativar', INATIVO: 'inativar', DESISTENTE: 'desistencia' }[situacao];
    const confirmou = await this.confirmacao.perguntar({
      titulo: `alunos.${chave}_titulo`,
      texto: `alunos.${chave}_texto`,
      confirmar: `alunos.${chave}`,
      dados: { nome: a.nome },
    });
    if (confirmou) await this.executar(() => this.servico.mudarSituacao(a.id, situacao));
  }

  protected async interromper(idioma: string): Promise<void> {
    const a = this.dados()!.aluno;
    const confirmou = await this.confirmacao.perguntar({
      titulo: 'alunos.interromper_titulo',
      texto: 'alunos.interromper_texto',
      confirmar: 'alunos.interromper',
      dados: { nome: a.nome, idioma },
    });
    if (confirmou) await this.executar(() => this.servico.interromperIdioma(a.id, idioma));
  }

  protected async abrirIdioma(idioma = ''): Promise<void> {
    const ref = this.janela.open<JanelaIdioma, DadosJanelaIdioma, Aluno>(JanelaIdioma, {
      data: { ...this.dados()!, idioma },
      width: '560px',
      maxWidth: '95vw',
    });
    const aluno = await firstValueFrom(ref.afterClosed());
    if (aluno) this.trocar(aluno);
  }

  private async executar(acao: () => Promise<Aluno>): Promise<void> {
    this.ocupado.set(true);
    try {
      this.trocar(await acao());
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupado.set(false);
    }
  }

  /** Relê a ficha: a linha do tempo também ganhou um registro. */
  protected async trocarFoto(): Promise<void> {
    const aluno = await this.servico.obter(Number(this.id())).catch(() => null);
    if (aluno) this.pagina.update((p) => p && { ...p, aluno });
  }
  private trocar(aluno: Aluno): void {
    this.pagina.update((p) => p && { ...p, aluno });
    this.avisos.sucesso('alunos.atualizado');
  }
}
