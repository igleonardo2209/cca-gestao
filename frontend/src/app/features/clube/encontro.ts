import {
  Component,
  computed,
  ElementRef,
  inject,
  input,
  resource,
  signal,
  viewChild,
} from '@angular/core';
import {
  MatAutocompleteModule,
  MatAutocompleteSelectedEvent,
  MatAutocompleteTrigger,
} from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { paraErroApi } from '../../core/erros';
import { SessaoService } from '../../core/sessao.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Estado } from '../../shared/estado';
import { DataLocalPipe, simplificar } from '../../shared/formatos';
import { ClubeService } from './clube.service';
import { AlunoDoClube, FolhaEncontro } from './modelos';

const MAX_ACHADOS = 30;

/** A presença de um encontro: busca o aluno em todas as turmas, e escolher o nome já salva. */
@Component({
  imports: [
    CabecalhoPagina,
    DataLocalPipe,
    Estado,
    MatAutocompleteModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    RouterLink,
    TranslocoDirective,
  ],
  templateUrl: './encontro.html',
  styles: `
    .busca {
      width: 100%;
      max-width: 520px;
    }
    .acoes [aria-pressed='true'] {
      border-color: transparent;
      background: #0f1f7a;
      color: #fff;
    }
    .detalhe {
      margin-left: 8px;
    }
  `,
})
export class PaginaEncontro {
  private readonly servico = inject(ClubeService);
  private readonly avisos = inject(AvisosService);
  protected readonly podeVerChampions = inject(SessaoService).pode('champions:ver');
  private readonly sugestoes = viewChild(MatAutocompleteTrigger);
  private readonly campo = viewChild<ElementRef<HTMLInputElement>>('campo');

  /** Do endereço. */
  readonly id = input.required<string>();
  protected readonly pagina = resource({
    params: () => Number(this.id()),
    loader: ({ params }) => this.servico.folha(params),
  });
  protected readonly dados = computed(() =>
    this.pagina.hasValue() ? this.pagina.value() : undefined,
  );
  protected readonly naoExiste = computed(
    () => !!this.pagina.error() && paraErroApi(this.pagina.error()).problema.status === 404,
  );
  protected readonly termo = signal('');
  protected readonly vazio = () => '';

  /** Só nomes que começam com o que foi digitado, em ordem alfabética e sem ligar para acento. */
  protected readonly achados = computed(() => {
    const inicio = simplificar(this.termo()).trimStart().replace(/\s+/g, ' ');
    const d = this.dados();
    if (!inicio || !d) return [];
    const vieram = new Set(d.presentes.map((a) => a.id));
    return d.alunos
      .filter((a) => simplificar(a.nome).startsWith(inicio))
      .sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR'))
      .slice(0, MAX_ACHADOS)
      .map((a) => ({ ...a, marcado: vieram.has(a.id) }));
  });
  /** O último marcado em cima, para conferir na hora. */
  protected readonly presentes = computed(() => [...(this.dados()?.presentes ?? [])].reverse());
  protected readonly pontos = computed(() => {
    const d = this.dados();
    const turmas = new Map<number, AlunoDoClube & { total: number }>();
    for (const a of d?.presentes ?? []) {
      const t = turmas.get(a.turmaId) ?? { ...a, total: 0 };
      t.total += d!.pontos.presenca + (a.venceu ? d!.pontos.vencedor : 0);
      turmas.set(a.turmaId, t);
    }
    return [...turmas.values()].sort(
      (x, y) => y.total - x.total || x.turma.localeCompare(y.turma, 'pt-BR'),
    );
  });

  protected escolher(e: MatAutocompleteSelectedEvent): void {
    this.marcar(e.option.value as AlunoDoClube);
  }
  /**
   * Quem digita rápido aperta Enter antes de a sugestão ficar marcada, e o Material ignora a tecla.
   * Se depois dela o campo continua igual, vale a primeira sugestão.
   */
  protected confirmar(): void {
    const termo = this.termo();
    const primeira = this.achados().find((a) => !a.marcado);
    setTimeout(() => {
      if (!termo || !primeira || this.termo() !== termo) return;
      this.sugestoes()?.closePanel();
      this.marcar(primeira);
    });
  }
  private marcar(a: AlunoDoClube): void {
    this.termo.set('');
    this.campo()!.nativeElement.value = '';
    void this.gravar(() => this.servico.marcar(Number(this.id()), a.id, false), 'clube.marcado', a);
  }
  protected trocarVitoria(a: AlunoDoClube & { venceu: boolean }): void {
    void this.gravar(() => this.servico.marcar(Number(this.id()), a.id, !a.venceu));
  }
  protected tirar(a: AlunoDoClube): void {
    void this.gravar(() => this.servico.desmarcar(Number(this.id()), a.id), 'clube.desmarcado', a);
    // O botão some junto com a linha: o foco volta para a busca.
    this.campo()?.nativeElement.focus({ preventScroll: true });
  }

  /** Um pedido de cada vez, na ordem dos toques: quem marca rápido não vê a lista voltar atrás. */
  private fila: Promise<unknown> = Promise.resolve();
  private gravar(
    acao: () => Promise<FolhaEncontro>,
    aviso?: string,
    aluno?: AlunoDoClube,
  ): Promise<unknown> {
    return (this.fila = this.fila.then(async () => {
      try {
        this.pagina.set(await acao());
        if (aviso) this.avisos.sucesso(aviso, { nome: aluno!.nome });
      } catch (e) {
        this.avisos.erro(e);
      }
    }));
  }
}
