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
import { LinhaDoTempo } from '../../shared/linha-do-tempo';
import { enderecoTexto } from '../../shared/modelos-pessoa';
import { LivrosService } from '../materiais/livros.service';
import { AlunosService } from './alunos.service';
import { DadosJanelaIdioma, JanelaIdioma } from './janela-idioma';
import { Aluno, SituacaoAluno, TOM_SITUACAO } from './modelos';

@Component({
  imports: [
    CabecalhoPagina,
    DataLocalPipe,
    Estado,
    Etiqueta,
    LinhaDoTempo,
    MascaraPipe,
    MatButtonModule,
    RouterLink,
    TranslocoDirective,
  ],
  templateUrl: './aluno.html',
})
export class FichaAluno {
  private readonly servico = inject(AlunosService);
  private readonly livros = inject(LivrosService);
  private readonly avisos = inject(AvisosService);
  private readonly confirmacao = inject(ConfirmacaoService);
  private readonly janela = inject(MatDialog);
  readonly id = input.required<string>();

  protected readonly podeEditar = inject(SessaoService).pode('alunos:editar');
  protected readonly tom = TOM_SITUACAO;
  protected readonly enderecoTexto = enderecoTexto;
  protected readonly idade = idade;
  protected readonly ocupado = signal(false);

  protected readonly pagina = resource({
    params: () => Number(this.id()),
    loader: async ({ params }) => {
      const [aluno, livros, idiomas] = await Promise.all([
        this.servico.obter(params),
        this.livros.listar(),
        this.livros.idiomas(),
      ]);
      return { aluno, livros, idiomas };
    },
  });
  protected readonly dados = computed(() =>
    this.pagina.hasValue() ? this.pagina.value() : undefined,
  );

  protected livro(id: number) {
    return this.dados()?.livros.find((l) => l.id === id);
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

  private trocar(aluno: Aluno): void {
    this.pagina.update((p) => p && { ...p, aluno });
    this.avisos.sucesso('alunos.atualizado');
  }
}
