import { inject, Pipe, PipeTransform } from '@angular/core';
import { PreferenciasService } from '../core/preferencias.service';
import { DataLocalPipe, hojeIso, somarDias } from './formatos';

/** Há quanto tempo: "há 5 minutos", "hoje, 14:10", "ontem, 09:00" e, antes disso, a data. */
@Pipe({ name: 'quando', pure: false })
export class QuandoPipe implements PipeTransform {
  private readonly preferencias = inject(PreferenciasService).atual;
  private readonly data = new DataLocalPipe();

  transform(em: string): string {
    const idioma = this.preferencias().idioma;
    const relativo = new Intl.RelativeTimeFormat(idioma, { numeric: 'auto' });
    const d = new Date(em);
    const minutos = Math.floor((Date.now() - d.getTime()) / 60_000);
    if (minutos < 1) return relativo.format(0, 'second');
    if (minutos < 60) return relativo.format(-minutos, 'minute');
    const dia = hojeIso(d);
    const hoje = hojeIso();
    const dias = dia === hoje ? 0 : dia === somarDias(hoje, -1) ? -1 : null;
    if (dias === null) return this.data.transform(em);
    return `${relativo.format(dias, 'day')}, ${d.toLocaleTimeString(idioma, { timeStyle: 'short' })}`;
  }
}
