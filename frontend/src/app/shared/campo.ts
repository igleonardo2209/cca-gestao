import { ChangeDetectorRef, Component, effect, inject, input } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslocoDirective } from '@jsverse/transloco';
import { CampoMascara, Mascara } from './formatos';

/** Campo de texto padrão. A mensagem vem de `campos.<erro>`, conforme a validação que falhou. */
@Component({
  selector: 'cca-campo',
  imports: [
    CampoMascara,
    MatFormFieldModule,
    MatInputModule,
    ReactiveFormsModule,
    TranslocoDirective,
  ],
  template: `
    <mat-form-field appearance="outline" *transloco="let t">
      <mat-label>{{ t(rotulo()) }}</mat-label>
      @if (linhas()) {
        <textarea
          matInput
          [rows]="linhas()!"
          [formControl]="controle()"
          [attr.maxlength]="maximo()"
        ></textarea>
      } @else {
        <input
          matInput
          [class.data-vazia]="tipo() === 'date' && !controle().value"
          [type]="tipo()"
          [formControl]="controle()"
          [ccaMascara]="mascara()"
          [attr.maxlength]="maximo()"
          [attr.aria-label]="descricao() || null"
          [teclado]="decimal() ? 'decimal' : null"
        />
      }
      @if (ajuda()) {
        <mat-hint>{{ t(ajuda()) }}</mat-hint>
      }
      <mat-error>{{ t('campos.' + erro()) }}</mat-error>
    </mat-form-field>
  `,
  styles: `
    :host,
    mat-form-field {
      display: block;
      min-width: 0;
      width: 100%;
    }
  `,
})
export class Campo {
  readonly rotulo = input.required<string>();
  readonly controle = input.required<FormControl>();
  readonly tipo = input<'text' | 'email' | 'date' | 'time' | 'number'>('text');
  readonly mascara = input<Mascara>();
  readonly maximo = input(120);
  /** Teclado de números com vírgula no celular. */
  readonly decimal = input(false);
  /** Nome completo para leitor de tela, quando o rótulo visível é só a unidade. */
  readonly descricao = input('');
  readonly ajuda = input('');
  /** Com valor, vira um campo de várias linhas. */
  readonly linhas = input<number>();

  constructor() {
    const tela = inject(ChangeDetectorRef);
    // O formulário pai muda "tocado" e erros sem passar por um input deste componente.
    effect((limpar) => {
      const s = this.controle().events.subscribe(() => tela.markForCheck());
      limpar(() => s.unsubscribe());
    });
  }

  protected erro(): string {
    const chave = Object.keys(this.controle().errors ?? {})[0] ?? 'required';
    return chave === 'pattern' ? 'required' : chave;
  }
}
