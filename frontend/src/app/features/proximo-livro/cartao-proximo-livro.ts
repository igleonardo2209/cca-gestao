import { Component, computed, inject, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { Estado } from '../../shared/estado';
import { Recorte, VerMais } from '../../shared/ver-mais';
import { AbrirPedido } from './abrir-pedido';
import { PedidoDeLivro } from './modelos';
import { ProximoLivroService } from './proximo-livro.service';

/** No dashboard: quem precisa pedir o próximo livro. */
@Component({
  selector: 'cca-cartao-proximo-livro',
  imports: [Estado, MatButtonModule, RouterLink, TranslocoDirective, VerMais],
  template: `
    <section class="cartao pilha" *transloco="let t">
      <div class="topo">
        <h2>{{ t('cartoes.proximo_livro') }}</h2>
        <a mat-stroked-button routerLink="/materiais/solicitacao-de-livro"
          >{{ t('proximo_livro.ver_lista')
          }}<span class="so-leitor">: {{ t('cartoes.proximo_livro') }}</span></a
        >
      </div>
      @if (painel.hasValue()) {
        @if (faltam().length) {
          <p>{{ t('proximo_livro.quantos', { n: faltam().length }) }}</p>
        }
        <ul #lista class="itens">
          @for (p of recorte.visiveis(); track p.alunoId + '-' + p.livroAtual + p.livroId) {
            <li>
              <span>
                <a class="ir" [routerLink]="['/alunos', p.alunoId]">{{ p.aluno }}</a>
                <span class="suave"
                  >{{ p.emoji }} {{ p.turma }} · {{ p.livro || t('proximo_livro.escolher') }}</span
                >
              </span>
              <button
                mat-stroked-button
                type="button"
                [attr.aria-label]="t('proximo_livro.solicitar') + ': ' + p.aluno"
                (click)="abrir(p)"
              >
                {{ t('proximo_livro.solicitar') }}
              </button>
            </li>
          } @empty {
            <li class="suave">
              {{ t('proximo_livro.vazio_FALTA', { n: painel.value().minimo }) }}
            </li>
          }
        </ul>
        <cca-ver-mais [de]="recorte" [titulo]="t('cartoes.proximo_livro')" [alvo]="lista" />
      } @else if (painel.isLoading()) {
        <cca-estado tipo="carregando" />
      } @else {
        <cca-estado tipo="erro"
          ><button mat-stroked-button type="button" (click)="painel.reload()">
            {{ t('acoes.tentar_de_novo') }}
          </button></cca-estado
        >
      }
    </section>
  `,
})
export class CartaoProximoLivro {
  private readonly servico = inject(ProximoLivroService);
  private readonly pedido = inject(AbrirPedido);
  protected readonly painel = resource({ loader: () => this.servico.painel() });
  protected readonly faltam = computed(() =>
    this.painel.hasValue() ? this.painel.value().pedidos.filter((p) => !p.compra) : [],
  );
  protected readonly recorte = new Recorte(this.faltam, () => 4);

  protected async abrir(p: PedidoDeLivro): Promise<void> {
    const novo = await this.pedido.abrir(p);
    if (novo) this.painel.set(novo);
  }
}
