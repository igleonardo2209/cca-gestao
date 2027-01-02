import { Component, computed, inject, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { AvisosService } from '../../core/avisos.service';
import { SessaoService } from '../../core/sessao.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { DataLocalPipe } from '../../shared/formatos';
import { Celula, Coluna, Tabela } from '../../shared/tabela';
import { JanelaPeriodo } from './janela-periodo';
import { MatriculasService } from './matriculas.service';
import { AlunoRenovacao, ContratoResumo, PainelMatriculas, TOM_CONTRATO } from './modelos';

type Filtro = AlunoRenovacao['situacao'];

/** Em cima, quem falta renovar para o ano novo; embaixo, todos os contratos. */
@Component({
  imports: [
    CabecalhoPagina,
    Celula,
    DataLocalPipe,
    Estado,
    Etiqueta,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    RouterLink,
    Tabela,
    TranslocoDirective,
  ],
  templateUrl: './matriculas.html',
  styles: `
    .numeros {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 170px), 1fr));
      gap: 12px;
    }
    .numeros button {
      display: grid;
      gap: 2px;
      min-height: 72px;
      padding: 12px 16px;
      border: 1px solid var(--linha);
      border-radius: 12px;
      background: var(--superficie);
      color: var(--texto);
      font: inherit;
      text-align: left;
      cursor: pointer;
    }
    .numeros button:hover {
      background: var(--realce);
    }
    .numeros button[aria-pressed='true'] {
      border-color: var(--primaria);
      box-shadow: inset 0 0 0 1px var(--primaria);
    }
    .numeros strong {
      font-size: 1.5rem;
      line-height: 1.2;
    }
  `,
})
export class Matriculas {
  private readonly servico = inject(MatriculasService);
  private readonly avisos = inject(AvisosService);
  private readonly janela = inject(MatDialog);
  private readonly t = inject(TranslocoService);
  protected readonly podeEditar = inject(SessaoService).pode('matriculas:editar');
  protected readonly podePeriodo = inject(SessaoService).pode('matriculas:periodo');
  protected readonly tom = TOM_CONTRATO;
  protected readonly filtros: Filtro[] = ['FALTA', 'EMITIDO', 'ASSINADO'];
  protected readonly filtro = signal<Filtro>('FALTA');
  protected readonly painel = resource({ loader: () => this.servico.painel() });
  private readonly dados = computed(() =>
    this.painel.hasValue() ? this.painel.value() : undefined,
  );
  protected readonly quantos = computed(() => {
    const l = this.dados()?.periodo?.alunos ?? [];
    return Object.fromEntries(
      this.filtros.map((f) => [f, l.filter((x) => x.situacao === f).length]),
    ) as Record<Filtro, number>;
  });
  protected readonly renovar = computed(
    () => this.dados()?.periodo?.alunos.filter((x) => x.situacao === this.filtro()) ?? [],
  );

  protected readonly colunasRenovar: Coluna<AlunoRenovacao>[] = [
    { id: 'aluno', rotulo: 'horarios.aluno', valor: (x) => `${x.aluno} (${x.codigo})` },
    { id: 'curso', rotulo: 'matriculas.curso', valor: (x) => `${x.idioma}: ${x.livro}` },
    { id: 'turma', rotulo: 'turmas.turma', valor: (x) => x.turma || '–', secundaria: true },
    { id: 'acao', rotulo: 'livros.acoes' },
  ];
  protected readonly colunas: Coluna<ContratoResumo>[] = [
    { id: 'numero', rotulo: 'documentos.numero', valor: (x) => x.numero },
    { id: 'aluno', rotulo: 'horarios.aluno', valor: (x) => `${x.aluno} (${x.codigo})` },
    {
      id: 'tipo',
      rotulo: 'matriculas.tipo',
      valor: (x) => `${this.t.translate(`matriculas.${x.tipo}`)} ${x.ano}`,
    },
    {
      id: 'curso',
      rotulo: 'matriculas.curso',
      valor: (x) => `${x.idioma}: ${x.livro}`,
      secundaria: true,
    },
    { id: 'data', rotulo: 'documentos.data', valor: (x) => x.data, secundaria: true },
    {
      id: 'situacao',
      rotulo: 'alunos.situacao',
      valor: (x) => this.t.translate(`matriculas.${x.situacao}`),
    },
    { id: 'acao', rotulo: 'livros.acoes' },
  ];

  protected async abrirPeriodo(): Promise<void> {
    const ref = this.janela.open<JanelaPeriodo, unknown, PainelMatriculas>(JanelaPeriodo, {
      data: this.dados()?.periodo ?? null,
      width: '480px',
      maxWidth: '95vw',
      disableClose: true,
    });
    const novo = await firstValueFrom(ref.afterClosed());
    if (!novo) return;
    this.painel.set(novo);
    this.avisos.sucesso('matriculas.periodo_salvo');
  }
}
