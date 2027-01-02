import { inject, Pipe, PipeTransform } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { TipoSolicitacao } from './modelos';

interface Pedido {
  tipo: TipoSolicitacao;
  livro: string;
  prova: string | null;
  paginas: string;
  assunto: string;
}
/** "Imprimir a prova 1-2 · Interchange 1", ou o assunto que a pessoa escreveu. */
@Pipe({ name: 'tituloSolicitacao', pure: false })
export class TituloSolicitacaoPipe implements PipeTransform {
  private readonly t = inject(TranslocoService);
  transform({ tipo, livro, prova, paginas, assunto }: Pedido): string {
    return this.t.translate(`solicitacoes.titulo_${tipo}`, { livro, prova, paginas, assunto });
  }
}
