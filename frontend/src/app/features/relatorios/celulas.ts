import { inject, Injectable } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { PreferenciasService } from '../../core/preferencias.service';
import { ColunaRelatorio, LinhaRelatorio, Relatorio, TipoColuna, Valor } from './modelos';

/** Uma casa, como na tela de Frequência: 69,96% não pode aparecer como 70%. */
const paraBaixo = (v: number) => Math.floor(v * 10 + 1e-7) / 10;

/** O mesmo valor na tela, no papel e na planilha. */
@Injectable({ providedIn: 'root' })
export class CelulasRelatorio {
  private readonly textos = inject(TranslocoService);
  private readonly preferencias = inject(PreferenciasService).atual;

  texto(valor: Valor | undefined, tipo: TipoColuna): string {
    if (valor === null || valor === undefined || valor === '') return '–';
    const idioma = this.preferencias().idioma;
    if (tipo === 'chaves')
      return String(valor)
        .split('|')
        .map((c) => this.textos.translate(c))
        .join(', ');
    if (tipo === 'data')
      return new Date(`${valor}T00:00:00Z`).toLocaleDateString(idioma, { timeZone: 'UTC' });
    if (tipo === 'percentual') return `${paraBaixo(Number(valor)).toLocaleString(idioma)}%`;
    return typeof valor === 'number'
      ? valor.toLocaleString(idioma, { maximumFractionDigits: 2 })
      : valor;
  }
  linha(l: LinhaRelatorio, colunas: ColunaRelatorio[]): string {
    return colunas.map((c) => this.texto(l[c.id], c.tipo)).join(' ');
  }

  /** Números e datas vão como números e datas, para a pessoa somar e ordenar no Excel. */
  async planilha(r: Relatorio, filtros: [string, string][]): Promise<Blob> {
    const { default: escrever } = await import('write-excel-file/browser');
    const t = (chave: string) => this.textos.translate(chave);
    const titulo = (value: string) => ({ value, type: String, fontWeight: 'bold' as const });
    const celula = (valor: Valor | undefined, tipo: TipoColuna) => {
      if (valor === null || valor === undefined || valor === '') return null;
      if (tipo === 'data')
        return { value: new Date(`${valor}T00:00:00Z`), type: Date, format: 'dd/mm/yyyy' };
      if (tipo === 'percentual')
        return { value: paraBaixo(Number(valor)) / 100, type: Number, format: '0.0%' };
      if (typeof valor === 'number') return { value: valor, type: Number };
      return { value: tipo === 'chaves' ? this.texto(valor, tipo) : valor, type: String };
    };
    const largura = (c: ColunaRelatorio) =>
      Math.min(
        45,
        Math.max(
          t(`relatorios.c_${c.id}`).length,
          ...r.linhas.slice(0, 500).map((l) => this.texto(l[c.id], c.tipo).length),
        ) + 3,
      );
    return escrever([
      {
        sheet: t('relatorios.aba_dados'),
        data: [
          r.colunas.map((c) => titulo(t(`relatorios.c_${c.id}`))),
          ...r.linhas.map((l) => r.colunas.map((c) => celula(l[c.id], c.tipo))),
        ],
        columns: r.colunas.map((c) => ({ width: largura(c) })),
        stickyRowsCount: 1,
        orientation: 'landscape',
      },
      {
        sheet: t('relatorios.aba_sobre'),
        data: [
          [titulo(t(`relatorios.${r.id}`))],
          ...filtros.map(([nome, valor]) => [titulo(nome), { value: valor, type: String }]),
          ...r.resumo.map((x) => [titulo(t(`relatorios.c_${x.id}`)), celula(x.valor, x.tipo)]),
        ],
        columns: [{ width: 32 }, { width: 45 }],
      },
    ]).toBlob();
  }
}
