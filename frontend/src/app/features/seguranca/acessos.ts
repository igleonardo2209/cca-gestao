import { Component, computed, inject, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { DataLocalPipe } from '../../shared/formatos';
import { Celula, Coluna, Tabela } from '../../shared/tabela';
import { Acesso, EVENTOS_RUINS } from './modelos';
import { SegurancaService } from './seguranca.service';

@Component({
  imports: [
    CabecalhoPagina,
    Celula,
    DataLocalPipe,
    Estado,
    Etiqueta,
    MatButtonModule,
    RouterLink,
    Tabela,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      <cca-cabecalho-pagina
        [titulo]="t('seguranca.acessos')"
        [descricao]="t('seguranca.acessos_texto')"
      >
        <a mat-stroked-button routerLink="/seguranca">{{ t('seguranca.voltar') }}</a>
      </cca-cabecalho-pagina>
      @if (lista.hasValue()) {
        <label
          ><input type="checkbox" #c [checked]="soRuins()" (change)="soRuins.set(c.checked)" />{{
            t('seguranca.so_problemas')
          }}</label
        >
        <cca-tabela [colunas]="colunas" [linhas]="linhas()" [titulo]="t('seguranca.acessos')">
          <ng-template ccaCelula="em" let-x>{{ x.em | dataLocal }}</ng-template>
          <ng-template ccaCelula="evento" let-x
            ><cca-etiqueta [tom]="ruim(x) ? 'erro' : 'neutro'">{{
              t('seguranca.E_' + x.evento)
            }}</cca-etiqueta>
            @if (x.rota) {
              <code>{{ x.rota }}</code>
            }
          </ng-template>
        </cca-tabela>
      } @else if (lista.error()) {
        <cca-estado tipo="erro"
          ><button mat-stroked-button type="button" (click)="lista.reload()">
            {{ t('acoes.tentar_de_novo') }}
          </button></cca-estado
        >
      } @else {
        <cca-estado tipo="carregando" />
      }
    </ng-container>
  `,
  styles: `
    code {
      display: block;
      margin-top: 4px;
      font-size: 0.8125rem;
      overflow-wrap: anywhere;
    }
    label {
      display: inline-flex;
      gap: 10px;
      align-items: center;
      min-height: 44px;
      margin-bottom: 8px;
      cursor: pointer;
    }
    input {
      width: 1.25rem;
      height: 1.25rem;
      accent-color: var(--primaria);
    }
  `,
})
export class Acessos {
  private readonly servico = inject(SegurancaService);
  private readonly t = inject(TranslocoService);
  protected readonly lista = resource({ loader: () => this.servico.acessos() });
  protected readonly soRuins = signal(false);
  protected readonly ruim = (x: Acesso) => EVENTOS_RUINS.includes(x.evento);
  protected readonly linhas = computed(() =>
    (this.lista.hasValue() ? this.lista.value() : []).filter(
      (x) => !this.soRuins() || this.ruim(x),
    ),
  );
  protected readonly colunas: Coluna<Acesso>[] = [
    { id: 'em', rotulo: 'seguranca.quando', valor: (x) => x.em },
    {
      id: 'quem',
      rotulo: 'seguranca.quem',
      valor: (x) => x.quem || this.t.translate('seguranca.desconhecido'),
    },
    {
      id: 'evento',
      rotulo: 'seguranca.evento',
      valor: (x) => `${this.t.translate(`seguranca.E_${x.evento}`)} ${x.rota ?? ''}`.trim(),
    },
    { id: 'aparelho', rotulo: 'seguranca.aparelho', valor: (x) => x.aparelho },
  ];
}
