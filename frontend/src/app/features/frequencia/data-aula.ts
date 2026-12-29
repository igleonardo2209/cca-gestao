import { inject, Pipe, PipeTransform } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { hojeIso } from '../../shared/formatos';

/** "Hoje" ou "segunda-feira, 8 de março". */
@Pipe({ name: 'dataAula', pure: false })
export class DataAulaPipe implements PipeTransform {
  private readonly t = inject(TranslocoService);

  transform(data: string): string {
    if (data === hojeIso()) return this.t.translate('frequencia.hoje');
    const texto = new Date(`${data}T00:00:00Z`).toLocaleDateString(this.t.getActiveLang(), {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      timeZone: 'UTC',
    });
    return texto.charAt(0).toUpperCase() + texto.slice(1);
  }
}
