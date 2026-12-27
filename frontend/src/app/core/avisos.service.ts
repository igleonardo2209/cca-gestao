import { inject, Injectable } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TranslocoService } from '@jsverse/transloco';
import { paraErroApi } from './erros';

@Injectable({ providedIn: 'root' })
export class AvisosService {
  private readonly barra = inject(MatSnackBar);
  private readonly t = inject(TranslocoService);

  sucesso(chave: string, dados?: Record<string, unknown>): void {
    this.barra.open(this.t.translate(chave, dados), undefined, { duration: 4000 });
  }

  erro(e: unknown): void {
    const { codigo, dados } = paraErroApi(e).problema;
    this.barra.open(this.t.translate(`erros.${codigo}`, dados), this.t.translate('acoes.fechar'), {
      duration: 10000,
      politeness: 'assertive',
    });
  }
}
