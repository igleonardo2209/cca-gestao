import { Component, computed, inject, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { Estado } from '../../shared/estado';
import { Recorte, VerMais } from '../../shared/ver-mais';
import { LivrosService } from '../materiais/livros.service';

/** Livros que ainda não têm avaliação em uso e, por isso, não recebem notas. */
@Component({
  selector: 'cca-livros-pendentes',
  imports: [Estado, MatButtonModule, RouterLink, TranslocoDirective, VerMais],
  template: `
    <section class="cartao pilha" *transloco="let t">
      <div class="topo">
        <h2>{{ t('inicio.pendentes') }}</h2>
        @if (recorte.sobra()) {
          <a mat-stroked-button routerLink="/materiais"
            >{{ t('painel.ver_todos', { n: semAvaliacao().length })
            }}<span class="so-leitor">: {{ t('inicio.pendentes') }}</span></a
          >
        }
      </div>
      @if (livros.isLoading()) {
        <cca-estado tipo="carregando" />
      } @else if (livros.error()) {
        <cca-estado tipo="erro"
          ><button mat-stroked-button type="button" (click)="livros.reload()">
            {{ t('acoes.tentar_de_novo') }}
          </button></cca-estado
        >
      } @else {
        <ul #pendentes class="itens">
          @for (m of recorte.visiveis(); track m.id) {
            <li>
              <span
                ><strong>{{ m.nome }}</strong> <span class="suave">{{ m.idioma }}</span></span
              >
              <a
                mat-stroked-button
                [routerLink]="['/materiais', m.id]"
                [attr.aria-label]="t('inicio.definir') + ': ' + m.nome"
                >{{ t('inicio.definir') }}</a
              >
            </li>
          } @empty {
            <li>{{ t('inicio.sem_pendentes') }}</li>
          }
        </ul>
        <cca-ver-mais [de]="recorte" [titulo]="t('inicio.pendentes')" [alvo]="pendentes" />
      }
    </section>
  `,
})
export class LivrosPendentes {
  private readonly servico = inject(LivrosService);
  protected readonly livros = resource({ loader: () => this.servico.listar() });
  protected readonly semAvaliacao = computed(() =>
    this.livros.hasValue() ? this.livros.value().filter((m) => !m.ativo) : [],
  );
  protected readonly recorte = new Recorte(this.semAvaliacao, () => 4);
}
