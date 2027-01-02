import { Component, computed, inject, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { mdiBookArrowRightOutline } from '@mdi/js';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { Icone } from '../../shared/icone';
import { Recorte, VerMais } from '../../shared/ver-mais';
import { AbrirPedido } from './abrir-pedido';
import { PedidoDeLivro } from './modelos';
import { ProximoLivroService } from './proximo-livro.service';
import { TurmaNoFim } from './turma-no-fim';

/** Uma linha de turmas: uma no celular, duas no tablet, três no computador. */
const A_VISTA = innerWidth < 720 ? 1 : innerWidth < 1100 ? 2 : 3;

interface Grupo {
  chave: string;
  pedidos: PedidoDeLivro[];
}

/** No dashboard: as turmas perto do fim do livro e quem, em cada uma, precisa pedir o próximo. */
@Component({
  selector: 'cca-cartao-proximo-livro',
  imports: [
    Estado,
    Etiqueta,
    Icone,
    MatButtonModule,
    RouterLink,
    TranslocoDirective,
    TurmaNoFim,
    VerMais,
  ],
  template: `
    <section class="cartao pilha" *transloco="let t">
      <div class="topo">
        <span class="selo"><cca-icone [desenho]="icone" /></span>
        <div class="titulo">
          <h2>{{ t('cartoes.proximo_livro') }}</h2>
          <p class="suave">{{ t('proximo_livro.resumo') }}</p>
        </div>
        <a mat-stroked-button routerLink="/materiais/solicitacao-de-livro"
          >{{ t('proximo_livro.ver_lista')
          }}<span class="so-leitor">: {{ t('cartoes.proximo_livro') }}</span></a
        >
      </div>
      @if (painel.hasValue()) {
        @if (grupos().length) {
          <div class="numeros">
            <cca-etiqueta tom="aviso">{{
              t('proximo_livro.quantos', { n: faltam().length })
            }}</cca-etiqueta>
            <cca-etiqueta tom="sucesso">{{
              t('proximo_livro.quantos_feitos', { n: feitos() })
            }}</cca-etiqueta>
          </div>
          <div #turmas class="turmas">
            @for (g of recorte.visiveis(); track g.chave) {
              <cca-turma-no-fim [pedidos]="g.pedidos" (pedir)="abrir($event)" />
            }
          </div>
          <cca-ver-mais
            rotulo="proximo_livro.mais_turmas"
            [de]="recorte"
            [titulo]="t('cartoes.proximo_livro')"
            [alvo]="turmas"
          />
        } @else {
          <p class="suave">{{ t('proximo_livro.vazio_FALTA', { n: painel.value().minimo }) }}</p>
        }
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
  styles: `
    :host {
      container-type: inline-size;
      display: block;
    }
    p {
      margin: 0;
    }
    /* O mesmo traço dos cartões que pedem uma ação. */
    section {
      border-left: 5px solid var(--primaria);
    }
    .titulo {
      flex: 1 1 200px;
    }
    .selo {
      display: grid;
      place-items: center;
      width: 44px;
      height: 44px;
      border-radius: 12px;
      background: var(--azul-selo);
    }
    .selo cca-icone {
      color: var(--azul);
    }
    .numeros {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .turmas {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 290px), 1fr));
      gap: 16px;
    }
  `,
})
export class CartaoProximoLivro {
  private readonly servico = inject(ProximoLivroService);
  private readonly pedido = inject(AbrirPedido);
  protected readonly icone = mdiBookArrowRightOutline;
  protected readonly painel = resource({ loader: () => this.servico.painel() });
  private readonly pedidos = computed(() =>
    this.painel.hasValue() ? this.painel.value().pedidos : [],
  );
  protected readonly faltam = computed(() => this.pedidos().filter((p) => !p.compra));
  protected readonly feitos = computed(() => this.pedidos().length - this.faltam().length);
  /** Por turma e livro: quem ficou sem o livro atual não se mistura com quem precisa do seguinte. */
  protected readonly grupos = computed((): Grupo[] => {
    const g = new Map<string, PedidoDeLivro[]>();
    for (const p of this.faltam()) {
      const chave = `${p.turmaId}-${p.livroId}`;
      g.set(chave, [...(g.get(chave) ?? []), p]);
    }
    return [...g].map(([chave, pedidos]) => ({ chave, pedidos }));
  });
  protected readonly recorte = new Recorte(this.grupos, () => A_VISTA);

  protected async abrir(p: PedidoDeLivro): Promise<void> {
    const novo = await this.pedido.abrir(p);
    if (novo) this.painel.set(novo);
  }
}
