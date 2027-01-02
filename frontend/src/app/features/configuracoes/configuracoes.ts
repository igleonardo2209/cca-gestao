import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import {
  mdiAccountKey,
  mdiBookOpenPageVariant,
  mdiCalendarRange,
  mdiChevronRight,
  mdiDomain,
  mdiFileDocumentOutline,
  mdiFileSign,
  mdiLock,
  mdiPalette,
  mdiTranslate,
  mdiTuneVariant,
} from '@mdi/js';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Icone } from '../../shared/icone';

/** Tudo o que a escola pode mudar, inclusive o que mora em outros módulos. */
@Component({
  imports: [CabecalhoPagina, Icone, RouterLink, TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
      <cca-cabecalho-pagina
        [titulo]="t('modulos.configuracoes')"
        [descricao]="t('configuracoes.descricao')"
      />
      @for (g of grupos; track g.titulo) {
        <section class="cartao pilha">
          <h2>{{ t('configuracoes.' + g.titulo) }}</h2>
          <ul class="linhas quadros">
            @for (i of g.itens; track i.id) {
              <li>
                <a [routerLink]="i.rota">
                  <cca-icone [desenho]="i.icone" />
                  <span class="texto"
                    ><strong>{{ t('configuracoes.ir_' + i.id) }}</strong
                    ><span class="suave">{{ t('configuracoes.ir_' + i.id + '_texto') }}</span></span
                  >
                  <cca-icone [desenho]="seta" />
                </a>
              </li>
            }
          </ul>
        </section>
      }
    </ng-container>
  `,
  styles: `
    .quadros {
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr));
    }
    .quadros a {
      height: 100%;
      box-sizing: border-box;
    }
  `,
})
export class Configuracoes {
  protected readonly seta = mdiChevronRight;
  protected readonly grupos = [
    {
      titulo: 'escola',
      itens: [
        { id: 'instituicao', rota: 'instituicao', icone: mdiDomain },
        { id: 'documentos', rota: 'documentos', icone: mdiFileDocumentOutline },
        { id: 'contrato', rota: 'contrato', icone: mdiFileSign },
      ],
    },
    {
      titulo: 'academico',
      itens: [
        { id: 'regras', rota: 'regras', icone: mdiTuneVariant },
        { id: 'materiais', rota: '/materiais', icone: mdiBookOpenPageVariant },
        { id: 'idiomas', rota: 'idiomas', icone: mdiTranslate },
        { id: 'ano', rota: '/avaliacoes/ano-letivo', icone: mdiCalendarRange },
      ],
    },
    {
      titulo: 'acesso',
      itens: [
        { id: 'permissoes', rota: '/usuarios/permissoes', icone: mdiAccountKey },
        { id: 'seguranca', rota: 'seguranca', icone: mdiLock },
        { id: 'interface', rota: '/conta', icone: mdiPalette },
      ],
    },
  ];
}
