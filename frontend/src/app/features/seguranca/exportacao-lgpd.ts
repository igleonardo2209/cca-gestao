import { inject, Injectable } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { hojeIso } from '../../shared/formatos';
import { Titular } from './privacidade';
import { PrivacidadeService } from './privacidade.service';

/** Uma planilha com uma aba por assunto, para entregar à pessoa. */
@Injectable({ providedIn: 'root' })
export class ExportacaoLgpd {
  private readonly servico = inject(PrivacidadeService);
  private readonly t = inject(TranslocoService);

  async baixar(quem: Titular): Promise<void> {
    const [{ default: escrever }, secoes] = await Promise.all([
      import('write-excel-file/browser'),
      this.servico.exportar(quem.tipo, quem.id),
    ]);
    const texto = (chave: string) => this.t.translate(chave);
    const valor = (v: string | number | boolean | null): string =>
      typeof v === 'boolean' ? texto(v ? 'historico.sim' : 'historico.nao') : String(v ?? '');
    const arquivo = await escrever(
      secoes.map((s) => ({
        sheet: texto(`privacidade.S_${s.id}`),
        data: [
          s.colunas.map((c) => ({
            value: texto(`auditoria.c_${c}`),
            type: String,
            fontWeight: 'bold' as const,
          })),
          // Sempre texto: CPF e telefone não podem perder o zero nem virar conta.
          ...s.linhas.map((l) => l.map((v) => ({ value: valor(v), type: String }))),
        ],
        columns: s.colunas.map(() => ({ width: 24 })),
        stickyRowsCount: 1,
      })),
    ).toBlob();
    const url = URL.createObjectURL(arquivo);
    // O nome da pessoa fica fora do nome do arquivo.
    Object.assign(document.createElement('a'), {
      href: url,
      download: `dados-${quem.codigo || `${quem.tipo}-${quem.id}`}-${hojeIso()}.xlsx`,
    }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
}
