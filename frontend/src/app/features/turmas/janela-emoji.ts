import {
  Component,
  computed,
  ElementRef,
  inject,
  resource,
  signal,
  viewChild,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { Estado } from '../../shared/estado';
import { BANDEIRAS, buscarEmojis, CATEGORIAS, Emoji } from './emoji';
import { EmojisService } from './emojis.service';

const MAXIMO = 240;
const PESSOAS = 1;

/** Escolha entre todas as bandeiras e emojis. Fecha com o escolhido. */
@Component({
  selector: 'cca-janela-emoji',
  imports: [
    Estado,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    TranslocoDirective,
  ],
  templateUrl: './janela-emoji.html',
  styleUrl: './janela-emoji.scss',
})
export class JanelaEmoji {
  private readonly servico = inject(EmojisService);
  private readonly idioma = inject(TranslocoService).getActiveLang();
  private readonly ref = inject<MatDialogRef<JanelaEmoji, string>>(MatDialogRef);
  protected readonly atual = inject<string>(MAT_DIALOG_DATA);
  private readonly grade = viewChild<ElementRef<HTMLElement>>('grade');

  protected readonly categorias = CATEGORIAS;
  protected readonly tons = ['✋', '✋🏻', '✋🏼', '✋🏽', '✋🏾', '✋🏿'];
  protected readonly categoria = signal<number>(BANDEIRAS);
  protected readonly tom = signal(0);
  protected readonly busca = signal('');
  /** Um só ponto de parada do Tab na grade; as setas andam dentro dela. */
  protected readonly foco = signal(0);

  protected readonly pagina = resource({ loader: () => this.servico.lista(this.idioma) });
  private readonly achados = computed<Emoji[]>(() => {
    const lista = this.pagina.hasValue() ? this.pagina.value() : [];
    return this.busca().trim()
      ? buscarEmojis(lista, this.busca())
      : lista.filter((x) => x.g === this.categoria());
  });
  protected readonly total = computed(() => this.achados().length);
  protected readonly visiveis = computed(() =>
    this.achados()
      .slice(0, this.busca().trim() ? MAXIMO : undefined)
      .map((x) => ({ nome: x.nome, e: x.tons?.[this.tom() - 1] ?? x.e })),
  );
  protected readonly temTom = computed(() => !this.busca().trim() && this.categoria() === PESSOAS);

  protected abrir(g: number): void {
    this.categoria.set(g);
    this.buscar('');
  }
  protected buscar(texto: string): void {
    this.busca.set(texto);
    this.foco.set(0);
    this.grade()?.nativeElement.scrollTo({ top: 0 });
  }
  protected escolher(e: string): void {
    this.ref.close(e);
  }

  protected andar(ev: KeyboardEvent): void {
    const botoes = [...this.grade()!.nativeElement.querySelectorAll('button')];
    const colunas = botoes.filter((x) => x.offsetTop === botoes[0].offsetTop).length;
    const passo = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: colunas, ArrowUp: -colunas }[ev.key];
    if (!passo) return;
    ev.preventDefault();
    const novo = this.foco() + passo;
    if (!botoes[novo]) return;
    this.foco.set(novo);
    botoes[novo].focus();
  }
}
