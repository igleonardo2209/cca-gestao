import { effect, inject, Injectable } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatPaginatorIntl } from '@angular/material/paginator';
import { TranslocoService } from '@jsverse/transloco';

@Injectable()
export class PaginadorTraduzido extends MatPaginatorIntl {
  constructor() {
    super();
    const t = inject(TranslocoService);
    const textos = toSignal(t.selectTranslateObject<Record<string, string>>('tabela'));
    effect(() => {
      const x = textos();
      if (!x) return;
      this.itemsPerPageLabel = x['por_pagina'];
      this.nextPageLabel = x['proxima'];
      this.previousPageLabel = x['anterior'];
      this.getRangeLabel = (pagina, tamanho, total) => {
        const inicio = total ? pagina * tamanho + 1 : 0;
        return `${inicio}–${Math.min(total, (pagina + 1) * tamanho)} ${x['de']} ${total}`;
      };
      this.changes.next();
    });
  }
}
