import { Component, computed, ElementRef, inject, resource, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslocoDirective } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { Campo } from '../../shared/campo';
import { Estado } from '../../shared/estado';
import { hojeIso, validaData } from '../../shared/formatos';
import { conferir, TEXTO } from '../../shared/formularios';
import { HorariosPipe } from '../../shared/horarios';
import { EquipeService } from '../equipe/equipe.service';
import { ConflitosService } from './conflitos';
import { AlunoDaTurma, Turma } from './modelos';
import { TurmasService } from './turmas.service';

const COMUNS = [
  MatButtonModule,
  MatDialogModule,
  MatFormFieldModule,
  MatInputModule,
  ReactiveFormsModule,
  TranslocoDirective,
];
const ESTILO = `
  .pilha {
    padding-top: 8px !important;
    gap: 12px;
  }
`;

/** Troca de turma. Só oferece turmas ativas do mesmo livro. */
@Component({
  imports: [...COMUNS, Estado, HorariosPipe],
  styles: ESTILO,
  template: `
    <form *transloco="let t" [formGroup]="form" (ngSubmit)="salvar()" novalidate>
      <h2 mat-dialog-title>{{ t('turmas.transferir_titulo', { nome: d.aluno.nome }) }}</h2>
      <mat-dialog-content class="pilha">
        @if (turmas.isLoading()) {
          <cca-estado tipo="carregando" />
        } @else if (destinos().length) {
          <mat-form-field appearance="outline">
            <mat-label>{{ t('turmas.destino') }}</mat-label>
            <select matNativeControl formControlName="destinoId">
              <option [ngValue]="null"></option>
              @for (x of destinos(); track x.id) {
                <option [ngValue]="x.id">
                  {{ x.nome }} ({{ x.horarios | horarios }}) ·
                  {{ t('turmas.n_vagas', { n: x.vagas }) }}
                </option>
              }
            </select>
            <mat-error>{{ t('campos.required') }}</mat-error>
          </mat-form-field>
          <p class="suave">{{ t('turmas.transferir_ajuda') }}</p>
        } @else {
          <p>{{ t('turmas.sem_destino', { livro: d.turma.livro }) }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-stroked-button type="button" mat-dialog-close>{{ t('acoes.cancelar') }}</button>
        @if (destinos().length) {
          <button mat-flat-button [disabled]="salvando()">{{ t('turmas.transferir') }}</button>
        }
      </mat-dialog-actions>
    </form>
  `,
})
export class JanelaTransferir {
  protected readonly d = inject<{ turma: Turma; aluno: AlunoDaTurma }>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<JanelaTransferir, Turma>>(MatDialogRef);
  private readonly servico = inject(TurmasService);
  private readonly conflitos = inject(ConflitosService);
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly salvando = signal(false);
  protected readonly form = inject(FormBuilder).group({
    destinoId: [null as number | null, Validators.required],
  });
  protected readonly turmas = resource({ loader: () => this.servico.listar() });
  protected readonly destinos = computed(() =>
    (this.turmas.hasValue() ? this.turmas.value() : []).filter(
      (x) =>
        x.situacao === 'ATIVA' && x.livroId === this.d.turma.livroId && x.id !== this.d.turma.id,
    ),
  );

  protected async salvar(): Promise<void> {
    if (this.salvando() || !conferir(this.form, this.raiz)) return;
    this.salvando.set(true);
    const t = await this.conflitos.tentar((autorizar) =>
      this.servico.transferir(
        this.d.turma.id,
        this.d.aluno.id,
        this.form.value.destinoId!,
        autorizar,
      ),
    );
    this.salvando.set(false);
    if (t) this.ref.close(t);
  }
}

/** A partir de que unidades as notas do aluno são cobradas. */
@Component({
  imports: COMUNS,
  styles: ESTILO,
  template: `
    <form *transloco="let t" [formGroup]="form" (ngSubmit)="salvar()" novalidate>
      <h2 mat-dialog-title>{{ t('turmas.unidade_titulo', { nome: d.aluno.nome }) }}</h2>
      <mat-dialog-content class="pilha">
        <mat-form-field appearance="outline">
          <mat-label>{{ t('turmas.unidade_campo') }}</mat-label>
          <select matNativeControl formControlName="desde">
            @for (p of d.turma.provas; track p; let i = $index) {
              <option [ngValue]="i + 1">{{ p }}</option>
            }
          </select>
        </mat-form-field>
        <p class="suave">{{ t('turmas.unidade_ajuda') }}</p>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-stroked-button type="button" mat-dialog-close>{{ t('acoes.cancelar') }}</button>
        <button mat-flat-button [disabled]="salvando()">{{ t('turmas.unidade_salvar') }}</button>
      </mat-dialog-actions>
    </form>
  `,
})
export class JanelaInicio {
  protected readonly d = inject<{ turma: Turma; aluno: AlunoDaTurma }>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<JanelaInicio, Turma>>(MatDialogRef);
  private readonly servico = inject(TurmasService);
  private readonly avisos = inject(AvisosService);
  protected readonly salvando = signal(false);
  protected readonly form = inject(FormBuilder).nonNullable.group({ desde: [this.d.aluno.desde] });

  protected async salvar(): Promise<void> {
    if (this.salvando()) return;
    this.salvando.set(true);
    try {
      this.ref.close(
        await this.servico.mudarInicio(
          this.d.turma.id,
          this.d.aluno.id,
          this.form.getRawValue().desde,
        ),
      );
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.salvando.set(false);
    }
  }
}

@Component({
  imports: [...COMUNS, Campo, Estado],
  styles: ESTILO,
  template: `
    <form *transloco="let t" [formGroup]="form" (ngSubmit)="salvar()" novalidate>
      <h2 mat-dialog-title>{{ t('substituicoes.janela', { nome: turma.professor }) }}</h2>
      <mat-dialog-content class="pilha">
        @if (professores.isLoading()) {
          <cca-estado tipo="carregando" />
        } @else {
          <mat-form-field appearance="outline">
            <mat-label>{{ t('substituicoes.substituto') }}</mat-label>
            <select matNativeControl formControlName="substitutoId">
              <option [ngValue]="null"></option>
              @for (p of possiveis(); track p.id) {
                <option [ngValue]="p.id">{{ p.nome }}</option>
              }
            </select>
            <mat-error>{{ t('campos.required') }}</mat-error>
          </mat-form-field>
          <div class="grade">
            <cca-campo rotulo="ausencias.de" tipo="date" [controle]="form.controls.inicio" />
            <cca-campo rotulo="ausencias.ate" tipo="date" [controle]="form.controls.fim" />
          </div>
          <cca-campo rotulo="ausencias.motivo" [maximo]="200" [controle]="form.controls.motivo" />
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-stroked-button type="button" mat-dialog-close>{{ t('acoes.cancelar') }}</button>
        <button mat-flat-button [disabled]="salvando() || professores.isLoading()">
          {{ t('substituicoes.registrar') }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
})
export class JanelaSubstituicao {
  protected readonly turma = inject<Turma>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<JanelaSubstituicao, Turma>>(MatDialogRef);
  private readonly servico = inject(TurmasService);
  private readonly equipe = inject(EquipeService);
  private readonly conflitos = inject(ConflitosService);
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly salvando = signal(false);
  private readonly fb = inject(FormBuilder);
  protected readonly form = this.fb.group(
    {
      substitutoId: this.fb.control<number | null>(null, Validators.required),
      inicio: this.fb.nonNullable.control(hojeIso(), [Validators.required, validaData]),
      fim: this.fb.nonNullable.control(hojeIso()),
      motivo: this.fb.nonNullable.control('', TEXTO),
    },
    {
      validators: (g) => {
        const fim = g.get('fim')!;
        fim.setErrors(
          Validators.required(fim) ??
            validaData(fim) ??
            (fim.value < g.get('inicio')!.value ? { ordem: true } : null),
        );
        return null;
      },
    },
  );
  protected readonly professores = resource({ loader: () => this.equipe.listar('professores') });
  protected readonly possiveis = computed(() =>
    (this.professores.hasValue() ? this.professores.value() : []).filter(
      (p) => p.ativo && p.id !== this.turma.professorId && p.idiomas.includes(this.turma.idioma),
    ),
  );

  protected async salvar(): Promise<void> {
    if (this.salvando() || !conferir(this.form, this.raiz)) return;
    const v = this.form.getRawValue();
    this.salvando.set(true);
    const t = await this.conflitos.tentar((autorizar) =>
      this.servico.substituir(this.turma.id, { ...v, substitutoId: v.substitutoId! }, autorizar),
    );
    this.salvando.set(false);
    if (t) this.ref.close(t);
  }
}
