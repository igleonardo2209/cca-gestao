import { Component, ElementRef, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslocoDirective } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { Campo } from '../../shared/campo';
import { DataLocalPipe, validaData } from '../../shared/formatos';
import { conferir } from '../../shared/formularios';
import { terminaDepois } from '../../shared/horarios';
import { DadosReposicao, Falta, PainelReposicoes } from './modelos';

export interface DadosJanelaReposicao {
  falta: Falta;
  professores: PainelReposicoes['professores'];
  /** Com ela, remarca. */
  atual?: DadosReposicao;
  gravar: (e: DadosReposicao) => Promise<PainelReposicoes>;
}

/** Escolhe professor, dia e horário. Só fecha depois de salvar: um conflito não perde o que foi digitado. */
@Component({
  imports: [
    Campo,
    DataLocalPipe,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    ReactiveFormsModule,
    TranslocoDirective,
  ],
  template: `
    <form *transloco="let t" [formGroup]="form" (ngSubmit)="salvar()" novalidate>
      @let titulo =
        t(d.atual ? 'reposicoes.remarcar_titulo' : 'reposicoes.marcar_titulo', {
          nome: d.falta.aluno,
        });
      <h2 mat-dialog-title>{{ titulo }}</h2>
      <mat-dialog-content class="pilha">
        <p>
          {{ t('reposicoes.falta_de', { data: d.falta.dataFalta | dataLocal }) }} ·
          {{ d.falta.turma }}
        </p>
        @if (professores.length) {
          <mat-form-field appearance="outline">
            <mat-label>{{ t('reposicoes.professor') }}</mat-label>
            <select matNativeControl formControlName="professorId">
              <option [ngValue]="0"></option>
              @for (p of professores; track p.id) {
                <option [ngValue]="p.id">{{ p.nome }}</option>
              }
            </select>
            <mat-error>{{ t('campos.required') }}</mat-error>
          </mat-form-field>
        } @else {
          <p class="erro" role="alert">
            {{ t('reposicoes.sem_professor', { idioma: d.falta.idioma }) }}
          </p>
        }
        <cca-campo rotulo="reposicoes.data" tipo="date" [controle]="form.controls.data" />
        <div class="horas">
          <cca-campo rotulo="reposicoes.inicio" tipo="time" [controle]="form.controls.inicio" />
          <cca-campo rotulo="reposicoes.fim" tipo="time" [controle]="form.controls.fim" />
        </div>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-stroked-button type="button" mat-dialog-close>{{ t('acoes.cancelar') }}</button>
        <button mat-flat-button [disabled]="ocupado() || !professores.length">
          {{ t('reposicoes.salvar') }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .horas {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
      gap: 0 16px;
    }
  `,
})
export class JanelaReposicao {
  protected readonly d = inject<DadosJanelaReposicao>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<JanelaReposicao, PainelReposicoes>>(MatDialogRef);
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly avisos = inject(AvisosService);
  protected readonly ocupado = signal(false);
  protected readonly professores = this.d.professores.filter(
    (p) => p.idiomas.includes(this.d.falta.idioma) || p.id === this.d.atual?.professorId,
  );
  protected readonly form = inject(FormBuilder).nonNullable.group(
    {
      professorId: [
        this.d.atual?.professorId ?? (this.professores.length === 1 ? this.professores[0].id : 0),
        Validators.min(1),
      ],
      data: [
        this.d.atual?.data ?? '',
        [
          Validators.required,
          validaData,
          (c: AbstractControl<string>) =>
            c.value && c.value < this.d.falta.dataFalta ? { antes_da_falta: true } : null,
        ],
      ],
      inicio: [this.d.atual?.inicio ?? '', Validators.required],
      fim: [this.d.atual?.fim ?? '', Validators.required],
    },
    { validators: terminaDepois },
  );

  protected async salvar(): Promise<void> {
    if (this.ocupado() || !conferir(this.form, this.raiz)) return;
    this.ocupado.set(true);
    try {
      this.ref.close(await this.d.gravar(this.form.getRawValue()));
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupado.set(false);
    }
  }
}
