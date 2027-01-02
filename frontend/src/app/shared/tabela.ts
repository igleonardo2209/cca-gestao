import { buscar } from './buscar';
import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  computed,
  contentChild,
  contentChildren,
  Directive,
  inject,
  input,
  linkedSignal,
  signal,
  TemplateRef,
} from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorIntl, MatPaginatorModule } from '@angular/material/paginator';
import { TranslocoDirective } from '@jsverse/transloco';
import { mdiArrowDown, mdiArrowUp, mdiUnfoldMoreHorizontal } from '@mdi/js';
import { Estado } from './estado';
import { Icone } from './icone';
import { PaginadorTraduzido } from './paginador';

export interface Coluna<T> {
  id: string;
  /** Chave de tradução do título. */
  rotulo: string;
  /** Valor usado para exibir, ordenar e filtrar. Sem ele, a coluna só tem conteúdo de template. */
  valor?: (linha: T) => string | number;
  numerica?: boolean;
  /** Some entre 768 e 1199 px. */
  secundaria?: boolean;
}

/** Conteúdo próprio de uma coluna: `<ng-template ccaCelula="id" let-linha>`. */
@Directive({ selector: 'ng-template[ccaCelula]' })
export class Celula {
  readonly ccaCelula = input.required<string>();
  readonly modelo = inject<TemplateRef<unknown>>(TemplateRef);
}

/** Como cada linha aparece em cartão: `<ng-template ccaCartao let-linha>`. */
@Directive({ selector: 'ng-template[ccaCartao]' })
export class Cartao {
  readonly modelo = inject<TemplateRef<unknown>>(TemplateRef);
}

const pedacos = <T>(c: Coluna<T>, l: T) => String(c.valor?.(l) ?? '').split(/, |: | \(/);

/** Tabela padrão: busca pelo começo do nome, ordenação, paginação e, no celular, uma ficha por linha. */
@Component({
  selector: 'cca-tabela',
  imports: [
    Estado,
    Icone,
    MatFormFieldModule,
    MatInputModule,
    MatPaginatorModule,
    NgTemplateOutlet,
    TranslocoDirective,
  ],
  providers: [{ provide: MatPaginatorIntl, useClass: PaginadorTraduzido }],
  host: { '[class.solta]': 'emCartoes()' },
  templateUrl: './tabela.html',
  styleUrl: './tabela.scss',
})
export class Tabela<T> {
  readonly colunas = input.required<Coluna<T>[]>();
  readonly linhas = input.required<T[]>();
  readonly titulo = input.required<string>();
  readonly buscavel = input(true);
  /** Campos extras em que a busca procura, além das colunas. */
  readonly termos = input<(linha: T) => string[]>(() => []);

  /** Mostra as mesmas linhas em cartões, com a busca e as páginas da tabela. */
  readonly emCartoes = input(false);

  protected readonly cartao = contentChild(Cartao);
  protected readonly celulas = contentChildren(Celula);
  protected readonly busca = signal('');
  protected readonly ordem = signal<{ id: string; sentido: 1 | -1 } | null>(null);
  protected readonly tamanho = signal(20);
  protected readonly icones = {
    subir: mdiArrowUp,
    descer: mdiArrowDown,
    livre: mdiUnfoldMoreHorizontal,
  };

  protected readonly modelos = computed(
    () => new Map(this.celulas().map((c) => [c.ccaCelula(), c.modelo])),
  );
  protected readonly filtradas = computed(() => {
    const colunas = this.colunas();
    const nome = colunas.find((c) => c.id === 'nome') ?? colunas.find((c) => c.id === 'aluno');
    // Uma célula pode ter vários valores, como "Inglês, Espanhol" ou "Nome (código)".
    const partes = (l: T) =>
      colunas.flatMap((c) => (c === nome ? pedacos(c, l).slice(1) : pedacos(c, l)));
    const linhas = buscar(
      this.linhas(),
      this.busca(),
      (l) => nome?.valor?.(l) ?? '',
      (l) => [...partes(l), ...this.termos()(l)],
    );
    const ordem = this.ordem();
    const valor = this.colunas().find((c) => c.id === ordem?.id)?.valor;
    if (!ordem || !valor) return linhas;
    return linhas.sort((a, b) => {
      const [x, y] = [valor(a), valor(b)];
      const r =
        typeof x === 'number' && typeof y === 'number'
          ? x - y
          : String(x).localeCompare(String(y), undefined, { numeric: true });
      return r * ordem.sentido;
    });
  });
  protected readonly pagina = linkedSignal({
    source: () => [this.busca(), this.linhas()],
    computation: () => 0,
  });
  protected readonly visiveis = computed(() =>
    this.filtradas().slice(this.pagina() * this.tamanho(), (this.pagina() + 1) * this.tamanho()),
  );

  protected ordenar(id: string): void {
    this.ordem.update((o) => ({ id, sentido: o?.id === id && o.sentido === 1 ? -1 : 1 }));
  }
  protected sentido(id: string): 'ascending' | 'descending' | 'none' {
    const o = this.ordem();
    return o?.id !== id ? 'none' : o.sentido === 1 ? 'ascending' : 'descending';
  }
}
