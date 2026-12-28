import { Component, inject, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { DataLocalPipe, hojeIso } from '../../shared/formatos';
import { PrivacidadeService } from './privacidade.service';

@Component({
  imports: [
    CabecalhoPagina,
    DataLocalPipe,
    Estado,
    Etiqueta,
    MatButtonModule,
    RouterLink,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      <cca-cabecalho-pagina
        [titulo]="t('seguranca.lgpd')"
        [descricao]="t('privacidade.lgpd_descricao')"
      >
        <a mat-stroked-button routerLink="/seguranca">{{ t('seguranca.voltar') }}</a>
        <a mat-flat-button routerLink="novo">{{ t('privacidade.novo_pedido') }}</a>
      </cca-cabecalho-pagina>
      @if (painel.hasValue()) {
        @let p = painel.value();
        <section class="cartao pilha">
          <h2>{{ t('privacidade.pedidos') }}</h2>
          <ul class="linhas quadros">
            @for (x of p.pedidos; track x.id) {
              <li>
                <a [routerLink]="[x.id]">
                  <span class="texto"
                    ><strong>{{ t('privacidade.P_' + x.tipo) }} · {{ x.titular.nome }}</strong
                    ><span class="suave"
                      >{{ x.em | dataLocal }} · {{ t('privacidade.prazo') }}:
                      {{ x.prazo | dataLocal }}</span
                    ></span
                  >
                  @if (x.situacao === 'ABERTO' && x.prazo < hoje) {
                    <cca-etiqueta tom="erro">{{ t('privacidade.atrasado') }}</cca-etiqueta>
                  } @else {
                    <cca-etiqueta [tom]="tons[x.situacao]">{{
                      t('privacidade.' + x.situacao)
                    }}</cca-etiqueta>
                  }
                </a>
              </li>
            } @empty {
              <li class="suave">{{ t('privacidade.sem_pedidos') }}</li>
            }
          </ul>
        </section>
        <section class="cartao pilha">
          <h2>{{ t('privacidade.fotos') }}</h2>
          <p class="suave">{{ t('privacidade.fotos_texto') }}</p>
          <ul class="linhas quadros">
            @for (x of p.semAutorizacao; track x.id) {
              <li>
                <a [routerLink]="['/alunos', x.id]"
                  ><span class="texto"
                    ><strong>{{ x.nome }}</strong
                    ><span class="suave">{{ x.codigo }}</span></span
                  ></a
                >
              </li>
            } @empty {
              <li class="suave">{{ t('privacidade.fotos_ok') }}</li>
            }
          </ul>
        </section>
        <section class="cartao pilha">
          <h2>{{ t('privacidade.guarda') }}</h2>
          <p class="suave">{{ t('privacidade.guarda_texto', { n: p.retencaoAnos }) }}</p>
          <ul class="linhas quadros">
            @for (x of p.vencidos; track x.id) {
              <li>
                <a routerLink="novo" [queryParams]="{ aluno: x.id }"
                  ><span class="texto"
                    ><strong>{{ x.nome }}</strong
                    ><span class="suave"
                      >{{ x.codigo }} ·
                      {{ t('privacidade.parado_desde', { data: (x.desde | dataLocal) }) }}</span
                    ></span
                  ></a
                >
              </li>
            } @empty {
              <li class="suave">{{ t('privacidade.guarda_ok') }}</li>
            }
          </ul>
          <div>
            <a mat-stroked-button routerLink="/configuracoes/seguranca">{{
              t('privacidade.mudar_prazo')
            }}</a>
          </div>
        </section>
      } @else if (painel.error()) {
        <cca-estado tipo="erro"
          ><button mat-stroked-button type="button" (click)="painel.reload()">
            {{ t('acoes.tentar_de_novo') }}
          </button></cca-estado
        >
      } @else {
        <cca-estado tipo="carregando" />
      }
    </ng-container>
  `,
})
export class Lgpd {
  private readonly servico = inject(PrivacidadeService);
  protected readonly painel = resource({ loader: () => this.servico.lgpd() });
  protected readonly hoje = hojeIso();
  protected readonly tons = { ABERTO: 'aviso', ATENDIDO: 'sucesso', NEGADO: 'neutro' } as const;
}
