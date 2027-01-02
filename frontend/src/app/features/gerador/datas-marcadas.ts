import { Component, input, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslocoDirective } from '@jsverse/transloco';
import { dataValida } from '../../shared/formatos';

/** Datas soltas: cada uma sai com um toque, e outra entra pelo campo. */
@Component({
  selector: 'cca-datas-marcadas',
  imports: [MatButtonModule, MatFormFieldModule, MatInputModule, TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
      @if (datas().length) {
        <ul>
          @for (d of datas(); track d) {
            <li>
              <button
                type="button"
                [attr.aria-label]="t('gerador.tirar', { data: curta(d) })"
                (click)="tirar.emit(d)"
              >
                {{ curta(d) }} <span aria-hidden="true">×</span>
              </button>
            </li>
          }
        </ul>
      }
      <div class="nova">
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>{{ t(rotulo()) }}</mat-label>
          <input
            matInput
            type="date"
            [class.data-vazia]="!nova()"
            [value]="nova()"
            [min]="de()"
            [max]="ate()"
            (input)="nova.set($any($event.target).value)"
          />
        </mat-form-field>
        <button mat-stroked-button type="button" [disabled]="!valida()" (click)="incluir()">
          {{ t('gerador.incluir') }}
        </button>
      </div>
    </ng-container>
  `,
  styles: `
    ul {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin: 0 0 12px;
      padding: 0;
      list-style: none;
    }
    li button {
      min-height: 36px;
      padding: 4px 12px;
      border: 1px solid var(--linha);
      border-radius: 8px;
      background: var(--realce);
      color: var(--texto);
      font: inherit;
      font-weight: 600;
      cursor: pointer;
    }
    .nova {
      display: flex;
      gap: 8px;
      align-items: center;
    }
    mat-form-field {
      flex: 1;
      min-width: 0;
    }
  `,
})
export class DatasMarcadas {
  readonly rotulo = input.required<string>();
  readonly datas = input.required<string[]>();
  readonly de = input('');
  readonly ate = input('');
  readonly incluiu = output<string>();
  readonly tirar = output<string>();
  protected readonly nova = signal('');
  protected readonly curta = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`;
  protected readonly valida = () => {
    const d = this.nova();
    return dataValida(d) && d >= this.de() && d <= this.ate() && !this.datas().includes(d);
  };
  protected incluir(): void {
    this.incluiu.emit(this.nova());
    this.nova.set('');
  }
}
