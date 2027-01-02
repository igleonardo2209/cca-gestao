import { inject, Injectable } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { JanelaPedido } from './janela-pedido';
import { PainelProximoLivro, PedidoDeLivro } from './modelos';

/** A mesma janela na lista, na ficha do aluno e no dashboard. */
@Injectable({ providedIn: 'root' })
export class AbrirPedido {
  private readonly janela = inject(MatDialog);

  /** A lista nova, ou `undefined` quando a pessoa desistiu. */
  abrir(p: PedidoDeLivro): Promise<PainelProximoLivro | undefined> {
    const ref = this.janela.open<JanelaPedido, PedidoDeLivro, PainelProximoLivro>(JanelaPedido, {
      data: p,
      width: '560px',
      maxWidth: '95vw',
      disableClose: true,
    });
    return firstValueFrom(ref.afterClosed());
  }
}
