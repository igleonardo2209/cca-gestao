import { Component, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { CAMPOS_PLANO, DadosPlano } from './modelos';

/** O planejamento só para leitura. */
@Component({
  selector: 'cca-campos-plano',
  imports: [TranslocoDirective],
  template: `
    <dl class="dados" *transloco="let t">
      @for (c of campos; track c) {
        <div>
          <dt>{{ t('planejamento.' + c) }}</dt>
          <dd>{{ plano()[c] || '–' }}</dd>
        </div>
      }
    </dl>
  `,
  styles: `
    dd {
      white-space: pre-line;
      overflow-wrap: anywhere;
    }
  `,
})
export class CamposPlano {
  readonly plano = input.required<DadosPlano>();
  protected readonly campos = CAMPOS_PLANO;
}
