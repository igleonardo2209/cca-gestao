import { inject, Pipe, PipeTransform } from '@angular/core';
import { PreferenciasService } from '../../core/preferencias.service';

/** "87,5%". Com uma casa, 69,6% não aparece como 70% ao lado de um alerta. */
@Pipe({ name: 'percentual', pure: false })
export class PercentualPipe implements PipeTransform {
  private readonly preferencias = inject(PreferenciasService).atual;

  transform(v: number | null): string {
    if (v === null) return '–';
    // Arredonda para baixo, para nunca mostrar mais do que o aluno tem.
    return `${(Math.floor(v * 10) / 10).toLocaleString(this.preferencias().idioma)}%`;
  }
}
