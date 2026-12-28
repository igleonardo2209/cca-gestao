import { Component, computed, inject, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { Estado } from '../../shared/estado';
import { LivrosService } from '../materiais/livros.service';

/** Livros que ainda não têm avaliação em uso e, por isso, não recebem notas. */
@Component({
  selector: 'cca-livros-pendentes',
  imports: [Estado, MatButtonModule, RouterLink, TranslocoDirective],
  template: `
    <section class="cartao pilha" *transloco="let t">
      <div class="topo">
        <h2>{{ t('inicio.pendentes') }}</h2>
        @if (semAvaliacao().length > maximo) {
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
        <ul class="itens">
          @for (m of semAvaliacao().slice(0, maximo); track m.id) {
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
      }
    </section>
  `,
})
export class LivrosPendentes {
  private readonly servico = inject(LivrosService);
  protected readonly maximo = 5;
  protected readonly livros = resource({ loader: () => this.servico.listar() });
  protected readonly semAvaliacao = computed(() =>
    this.livros.hasValue() ? this.livros.value().filter((m) => !m.ativo) : [],
  );
}
