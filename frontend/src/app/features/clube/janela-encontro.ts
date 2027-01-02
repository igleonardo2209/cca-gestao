import { Component, computed, ElementRef, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslocoDirective } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { Campo } from '../../shared/campo';
import { hojeIso, validaData } from '../../shared/formatos';
import { conferir } from '../../shared/formularios';
import { terminaDepois } from '../../shared/horarios';
import { ClubeService } from './clube.service';
import { Encontro, MAX_TEMA, PainelClube } from './modelos';

export interface DadosJanelaEncontro {
  /** Com ele, altera. */
  atual: Encontro | null;
  /** De onde vêm as sugestões de um encontro novo. */
  anterior: Encontro | null;
  professores: PainelClube['professores'];
}

/** Dia, horário, professor e tema de um encontro. Só fecha depois de salvar. */
@Component({
  imports: [
    Campo,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    ReactiveFormsModule,
    TranslocoDirective,
  ],
  template: `
    <form *transloco="let t" [formGroup]="form" (ngSubmit)="salvar()" novalidate>
      <h2 mat-dialog-title>{{ t(d.atual ? 'clube.editar_titulo' : 'clube.novo') }}</h2>
      <mat-dialog-content class="pilha">
        @if (d.atual?.registrado) {
          <p>{{ t('clube.editar_ajuda') }}</p>
        }
        <cca-campo rotulo="clube.data" tipo="date" [controle]="form.controls.data" />
        <div class="horas">
          <cca-campo rotulo="reposicoes.inicio" tipo="time" [controle]="form.controls.inicio" />
          <cca-campo rotulo="reposicoes.fim" tipo="time" [controle]="form.controls.fim" />
        </div>
        <mat-form-field appearance="outline">
          <mat-label>{{ t('clube.idioma') }}</mat-label>
          <select matNativeControl formControlName="idioma" (change)="conferirProfessor()">
            @for (i of idiomas; track i) {
              <option [ngValue]="i">{{ i }}</option>
            }
          </select>
          <mat-error>{{ t('campos.required') }}</mat-error>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>{{ t('reposicoes.professor') }}</mat-label>
          <select matNativeControl formControlName="professorId">
            <option [ngValue]="0"></option>
            @for (p of professores(); track p.id) {
              <option [ngValue]="p.id">{{ p.nome }}</option>
            }
          </select>
          <mat-error>{{ t('campos.required') }}</mat-error>
        </mat-form-field>
        <cca-campo rotulo="clube.tema" [maximo]="maxTema" [controle]="form.controls.tema" />
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-stroked-button type="button" mat-dialog-close>{{ t('acoes.cancelar') }}</button>
        <button mat-flat-button [disabled]="ocupado()">{{ t('clube.salvar') }}</button>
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
export class JanelaEncontro {
  protected readonly d = inject<DadosJanelaEncontro>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<JanelaEncontro, PainelClube>>(MatDialogRef);
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly servico = inject(ClubeService);
  private readonly avisos = inject(AvisosService);
  protected readonly maxTema = MAX_TEMA;
  protected readonly ocupado = signal(false);
  protected readonly idiomas = [...new Set(this.d.professores.flatMap((p) => p.idiomas))].sort();
  private readonly base = this.d.atual ?? this.d.anterior;
  protected readonly form = inject(FormBuilder).nonNullable.group(
    {
      data: [this.d.atual?.data ?? hojeIso(), [Validators.required, validaData]],
      inicio: [this.base?.inicio ?? '', Validators.required],
      fim: [this.base?.fim ?? '', Validators.required],
      idioma: [
        this.base && this.idiomas.includes(this.base.idioma)
          ? this.base.idioma
          : (this.idiomas[0] ?? ''),
        Validators.required,
      ],
      professorId: [this.base?.professorId ?? 0, Validators.min(1)],
      tema: [this.d.atual?.tema ?? ''],
    },
    { validators: terminaDepois },
  );
  private readonly idioma = toSignal(this.form.controls.idioma.valueChanges, {
    initialValue: this.form.controls.idioma.value,
  });
  protected readonly professores = computed(() =>
    this.d.professores.filter((p) => p.idiomas.includes(this.idioma())),
  );

  constructor() {
    // Com a presença salva, os alunos já são daquele idioma.
    if (this.d.atual?.registrado) this.form.controls.idioma.disable();
    this.conferirProfessor();
  }

  /** Quem não dá aula do idioma sai da escolha; se só uma pessoa dá, ela já vem marcada. */
  protected conferirProfessor(): void {
    const { professorId } = this.form.controls;
    const lista = this.professores();
    if (!lista.some((p) => p.id === professorId.value))
      professorId.setValue(lista.length === 1 ? lista[0].id : 0);
  }

  protected async salvar(): Promise<void> {
    if (this.ocupado() || !conferir(this.form, this.raiz)) return;
    this.ocupado.set(true);
    try {
      this.ref.close(await this.servico.gravar(this.d.atual?.id ?? null, this.form.getRawValue()));
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupado.set(false);
    }
  }
}
