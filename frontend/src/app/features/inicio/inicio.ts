import { Component, computed, inject, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { SessaoService } from '../../core/sessao.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Estado } from '../../shared/estado';
import { Icone } from '../../shared/icone';
import { ProximaAula } from '../frequencia/proxima-aula';
import { LivrosService } from '../materiais/livros.service';
import { PendenciasDePlano } from '../planejamento/pendencias';

/** Página inicial da Fase 2. O dashboard com indicadores e gráficos entra na Fase 3. */
@Component({
  imports: [
    CabecalhoPagina,
    Estado,
    Icone,
    MatButtonModule,
    PendenciasDePlano,
    ProximaAula,
    RouterLink,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      <cca-cabecalho-pagina
        [titulo]="t('inicio.ola', { nome: primeiroNome() })"
        [descricao]="t('inicio.descricao')"
      />

      @if (sessao.pode('chamada:registrar') && !sessao.alcancaTodos('chamada:registrar')) {
        <cca-proxima-aula />
      }

      @if (sessao.pode('planejamento:ver')) {
        <cca-pendencias-plano />
      }

      @if (sessao.pode('materiais:editar')) {
        <section class="cartao pilha">
          <h2>{{ t('inicio.pendentes') }}</h2>
          @if (livros.isLoading()) {
            <cca-estado tipo="carregando" />
          } @else if (livros.error()) {
            <cca-estado tipo="erro"
              ><button mat-stroked-button (click)="livros.reload()">
                {{ t('acoes.tentar_de_novo') }}
              </button></cca-estado
            >
          } @else {
            <ul class="lista">
              @for (m of semAvaliacao(); track m.id) {
                <li>
                  <span
                    ><strong>{{ m.nome }}</strong
                    >&ngsp;<span class="suave">{{ m.idioma }}</span></span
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
      }

      <section>
        <h2>{{ t('inicio.modulos') }}</h2>
        <ul class="modulos">
          @for (i of modulos(); track i.id) {
            <li>
              <a class="cartao" [routerLink]="i.rota">
                <cca-icone [desenho]="i.icone" />
                <span
                  ><strong>{{ t('modulos.' + i.id) }}</strong>
                  <small class="suave">{{
                    i.disponivel ? t('inicio.disponivel') : t('pendente.fase', { fase: i.fase })
                  }}</small></span
                >
              </a>
            </li>
          }
        </ul>
      </section>
    </ng-container>
  `,
  styles: `
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    .lista li {
      display: flex;
      flex-wrap: wrap;
      gap: 8px 16px;
      justify-content: space-between;
      align-items: center;
      padding: 10px 0;
      border-top: 1px solid var(--linha);
    }
    .modulos {
      display: grid;
      gap: 12px;
      grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
      margin-top: 12px;
    }
    .modulos a {
      display: flex;
      gap: 12px;
      align-items: center;
      height: 100%;
      padding: 16px;
      color: var(--texto);
      text-decoration: none;
    }
    .modulos a:hover {
      border-color: var(--primaria);
    }
    .modulos cca-icone {
      color: var(--primaria);
    }
    small {
      display: block;
    }
  `,
})
export class Inicio {
  private readonly servico = inject(LivrosService);
  protected readonly sessao = inject(SessaoService);
  protected readonly primeiroNome = computed(() => this.sessao.atual()?.nome.split(' ')[0] ?? '');
  protected readonly modulos = computed(() =>
    this.sessao
      .menu()
      .flatMap((g) => g.itens)
      .filter((i) => i.id !== 'dashboard'),
  );
  protected readonly livros = resource({ loader: () => this.servico.listar() });
  protected readonly semAvaliacao = computed(() =>
    this.livros.hasValue() ? this.livros.value().filter((m) => !m.ativo) : [],
  );
}
