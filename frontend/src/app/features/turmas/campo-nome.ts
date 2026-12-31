import {
  ChangeDetectorRef,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslocoDirective } from '@jsverse/transloco';
import { buscar } from '../../shared/buscar';
import { Pais } from './paises';

/** Nome da turma nova: sugere países ainda sem turma, mas aceita qualquer nome. */
@Component({
  selector: 'cca-campo-nome',
  imports: [
    MatAutocompleteModule,
    MatFormFieldModule,
    MatInputModule,
    ReactiveFormsModule,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      <mat-form-field appearance="outline">
        <mat-label>{{ t('turmas.nome') }}</mat-label>
        <input
          matInput
          #campo
          maxlength="60"
          autocomplete="off"
          [formControl]="controle()"
          [matAutocomplete]="lista"
          (input)="termo.set(campo.value)"
        />
        <mat-hint>{{ t('turmas.nome_ajuda') }}</mat-hint>
        <mat-error>{{ t('campos.required') }}</mat-error>
      </mat-form-field>
      <mat-autocomplete
        #lista="matAutocomplete"
        [aria-label]="t('turmas.nome_sugestoes')"
        (optionSelected)="escolher($event.option.value)"
      >
        @for (p of achados(); track p.nome) {
          <mat-option [value]="p.nome">
            <span aria-hidden="true">{{ p.bandeira }}</span> {{ p.nome }}
          </mat-option>
        }
      </mat-autocomplete>
    </ng-container>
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
export class CampoNome {
  readonly controle = input.required<FormControl<string>>();
  readonly paises = input.required<Pais[]>();
  readonly escolhido = output<Pais>();
  protected readonly termo = signal('');
  protected readonly achados = computed(() => buscar(this.paises(), this.termo(), (p) => p.nome));

  constructor() {
    const tela = inject(ChangeDetectorRef);
    // "Salvar" marca o campo como tocado sem passar por um input deste componente.
    effect((limpar) => {
      const s = this.controle().events.subscribe(() => tela.markForCheck());
      limpar(() => s.unsubscribe());
    });
  }

  protected escolher(nome: string): void {
    this.termo.set(nome);
    this.escolhido.emit(this.paises().find((p) => p.nome === nome)!);
  }
}
