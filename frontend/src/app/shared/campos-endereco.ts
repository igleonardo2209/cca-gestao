import { Component, input } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslocoDirective } from '@jsverse/transloco';
import { Campo } from './campo';
import { grupoEndereco } from './formularios';
import { UFS } from './modelos-pessoa';

@Component({
  selector: 'cca-campos-endereco',
  imports: [Campo, MatFormFieldModule, MatInputModule, ReactiveFormsModule, TranslocoDirective],
  template: `
    <div class="grade" *transloco="let t">
      <cca-campo
        rotulo="pessoas.cep"
        [controle]="grupo().controls.cep"
        mascara="cep"
        [maximo]="9"
      />
      <cca-campo rotulo="pessoas.logradouro" [controle]="grupo().controls.logradouro" />
      <cca-campo rotulo="pessoas.numero" [controle]="grupo().controls.numero" [maximo]="10" />
      <cca-campo
        rotulo="pessoas.complemento"
        [controle]="grupo().controls.complemento"
        [maximo]="60"
      />
      <cca-campo rotulo="pessoas.bairro" [controle]="grupo().controls.bairro" [maximo]="80" />
      <cca-campo rotulo="pessoas.cidade" [controle]="grupo().controls.cidade" [maximo]="80" />
      <mat-form-field appearance="outline">
        <mat-label>{{ t('pessoas.uf') }}</mat-label>
        <select matNativeControl [formControl]="grupo().controls.uf">
          <option value=""></option>
          @for (uf of ufs; track uf) {
            <option [value]="uf">{{ uf }}</option>
          }
        </select>
      </mat-form-field>
    </div>
  `,
})
export class CamposEndereco {
  readonly grupo = input.required<ReturnType<typeof grupoEndereco>>();
  protected readonly ufs = UFS;
}
