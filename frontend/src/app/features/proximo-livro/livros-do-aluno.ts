import { Component, inject, input, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { TranslocoDirective } from '@jsverse/transloco';
import { reais } from '../../shared/dinheiro';
import { Etiqueta } from '../../shared/etiqueta';
import { DataLocalPipe } from '../../shared/formatos';
import { AbrirPedido } from './abrir-pedido';
import { PedidoDeLivro } from './modelos';
import { ProximoLivroService } from './proximo-livro.service';

/** Na ficha do aluno: o próximo livro a pedir e os já pedidos. Sem nenhum, não aparece. */
@Component({
  selector: 'cca-livros-do-aluno',
  imports: [DataLocalPipe, Etiqueta, MatButtonModule, TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
      @if (lista.hasValue() && lista.value().length) {
        <section class="cartao pilha" aria-labelledby="titulo-proximo-livro">
          <h2 id="titulo-proximo-livro">{{ t('proximo_livro.titulo') }}</h2>
          <ul class="itens">
            @for (p of lista.value(); track p.compra?.id ?? p.livroAtual + p.livroId) {
              <li>
                <span>
                  <strong>{{ p.livro || t('proximo_livro.escolher') }}</strong>
                  @if (p.compra; as c) {
                    <span class="suave"
                      >R$ {{ valor(c.valor) }} · {{ t('proximo_livro.f_' + c.forma) }} ·
                      {{ t('proximo_livro.pago_por', { nome: c.pagador }) }} ·
                      {{ t('proximo_livro.pedido_em', { data: (c.data | dataLocal) }) }}</span
                    >
                  } @else {
                    <span class="suave">{{
                      p.percentual === null
                        ? p.livroAtual
                        : t('proximo_livro.fez', { n: inteiro(p.percentual), livro: p.livroAtual })
                    }}</span>
                  }
                </span>
                <span class="acoes">
                  <cca-etiqueta [tom]="p.compra ? 'sucesso' : 'aviso'">{{
                    t(p.compra ? 'proximo_livro.SOLICITADO' : 'proximo_livro.falta_um')
                  }}</cca-etiqueta>
                  @if (p.compra) {
                    <button
                      mat-stroked-button
                      type="button"
                      [attr.aria-label]="t('proximo_livro.corrigir') + ': ' + p.livro"
                      (click)="abrir(p)"
                    >
                      {{ t('proximo_livro.corrigir') }}
                    </button>
                  } @else {
                    <button mat-flat-button type="button" (click)="abrir(p)">
                      {{ t('proximo_livro.solicitar') }}
                    </button>
                  }
                </span>
              </li>
            }
          </ul>
        </section>
      } @else if (lista.error()) {
        <section class="cartao pilha">
          <h2>{{ t('proximo_livro.titulo') }}</h2>
          <button mat-stroked-button type="button" (click)="lista.reload()">
            {{ t('acoes.tentar_de_novo') }}
          </button>
        </section>
      }
    </ng-container>
  `,
})
export class LivrosDoAluno {
  private readonly servico = inject(ProximoLivroService);
  private readonly pedido = inject(AbrirPedido);
  readonly alunoId = input.required<number>();
  protected readonly valor = reais;
  protected readonly inteiro = Math.floor;
  protected readonly lista = resource({
    params: () => this.alunoId(),
    loader: ({ params }) => this.servico.doAluno(params),
  });

  protected async abrir(p: PedidoDeLivro): Promise<void> {
    const novo = await this.pedido.abrir(p);
    if (novo) this.lista.set(novo.pedidos.filter((x) => x.alunoId === this.alunoId()));
  }
}
