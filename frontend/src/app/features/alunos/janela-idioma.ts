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
import { hojeIso, validaPassado } from '../../shared/formatos';
import { conferir, TEXTO } from '../../shared/formularios';
import { IdiomaEnsino, Livro } from '../materiais/modelos';
import { AlunosService } from './alunos.service';
import { Aluno } from './modelos';

export interface DadosJanelaIdioma {
  aluno: Aluno;
  livros: Livro[];
  idiomas: IdiomaEnsino[];
  /** Já escolhido, ao retomar um idioma parado. */
  idioma: string;
}

/** Começa, retoma ou reposiciona o aluno em um idioma, com teste de nivelamento quando houver. */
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
      <h2 mat-dialog-title>{{ t('nivelamento.janela', { nome: d.aluno.nome }) }}</h2>
      <mat-dialog-content class="pilha">
        <mat-form-field appearance="outline">
          <mat-label>{{ t('livros.idioma') }}</mat-label>
          <select matNativeControl formControlName="idioma" (change)="trocarIdioma()">
            <option value=""></option>
            @for (i of d.idiomas; track i.nome) {
              <option [value]="i.nome">{{ i.nome }}</option>
            }
          </select>
          <mat-error>{{ t('livros.idioma_vazio') }}</mat-error>
        </mat-form-field>
        @if (obrigatorio()) {
          <p role="status">{{ t('nivelamento.obrigatorio') }}</p>
        } @else {
          <label class="opcao"
            ><input type="checkbox" formControlName="fezTeste" />{{ t('nivelamento.fez') }}</label
          >
        }
        @if (comTeste()) {
          <fieldset [formGroup]="form.controls.teste">
            <legend>{{ t('nivelamento.titulo') }}</legend>
            <div class="grade">
              <cca-campo
                rotulo="nivelamento.data"
                tipo="date"
                [controle]="form.controls.teste.controls.data"
              />
              <mat-form-field appearance="outline">
                <mat-label>{{ t('nivelamento.nivel') }}</mat-label>
                <select matNativeControl formControlName="nivel" (change)="sugerir()">
                  <option value=""></option>
                  @for (n of niveis(); track n) {
                    <option [value]="n">{{ n }}</option>
                  }
                </select>
                <mat-error>{{ t('campos.required') }}</mat-error>
              </mat-form-field>
              <cca-campo
                rotulo="nivelamento.resultado"
                [controle]="form.controls.teste.controls.resultado"
              />
              <cca-campo
                rotulo="nivelamento.aplicado_por"
                [controle]="form.controls.teste.controls.aplicadoPor"
              />
              <cca-campo
                rotulo="nivelamento.observacao"
                [maximo]="300"
                [controle]="form.controls.teste.controls.observacao"
              />
            </div>
          </fieldset>
        }
        <mat-form-field appearance="outline">
          <mat-label>{{ t('livros.nome') }}</mat-label>
          <select matNativeControl formControlName="livroId">
            <option [ngValue]="null"></option>
            @for (l of livros(); track l.id) {
              <option [ngValue]="l.id">
                {{ l.nome }}{{ l.nivel ? ' (' + l.nivel + ')' : '' }}
              </option>
            }
          </select>
          <mat-hint>{{ t('nivelamento.livro_ajuda') }}</mat-hint>
          <mat-error>{{ t('campos.required') }}</mat-error>
        </mat-form-field>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-stroked-button type="button" mat-dialog-close>{{ t('acoes.cancelar') }}</button>
        <button mat-flat-button [disabled]="salvando()">{{ t('nivelamento.salvar') }}</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    fieldset {
      margin: 0;
      padding: 16px;
      min-width: 0;
      border: 1px solid var(--linha);
      border-radius: 8px;
    }
    .pilha {
      padding-top: 8px !important;
      gap: 12px;
    }
  `,
})
export class JanelaIdioma {
  protected readonly d = inject<DadosJanelaIdioma>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<JanelaIdioma, Aluno>>(MatDialogRef);
  private readonly servico = inject(AlunosService);
  private readonly avisos = inject(AvisosService);
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly salvando = signal(false);

  protected readonly form = this.fb.group({
    idioma: [this.d.idioma, Validators.required],
    fezTeste: [false],
    livroId: this.fb.control<number | null>(null, Validators.required),
    teste: this.fb.group({
      data: [hojeIso(), [Validators.required, validaPassado]],
      nivel: ['', Validators.required],
      resultado: ['', TEXTO],
      aplicadoPor: ['', TEXTO],
      observacao: [''],
    }),
  });
  private readonly valores = toSignal(this.form.valueChanges, { initialValue: this.form.value });
  protected readonly obrigatorio = computed(
    () =>
      this.d.aluno.exigeNivelamento ||
      this.d.aluno.percursos.some(
        (p) => p.idioma === this.valores().idioma && p.situacao !== 'CONCLUIDO',
      ),
  );
  protected readonly comTeste = computed(() => this.obrigatorio() || !!this.valores().fezTeste);
  protected readonly livros = computed(() =>
    this.d.livros.filter((l) => l.disponivel && l.idioma === this.valores().idioma),
  );
  protected readonly niveis = computed(
    () => this.d.idiomas.find((i) => i.nome === this.valores().idioma)?.niveis ?? [],
  );

  protected trocarIdioma(): void {
    this.form.patchValue({ livroId: null, teste: { nivel: '' } });
  }
  /** Sugere o primeiro livro do nível identificado; a pessoa pode trocar. */
  protected sugerir(): void {
    const nivel = this.form.controls.teste.controls.nivel.value;
    const livro = this.livros().find((l) => l.nivel === nivel);
    if (livro) this.form.patchValue({ livroId: livro.id });
  }

  protected async salvar(): Promise<void> {
    const { teste } = this.form.controls;
    // Desligado, o teste não conta na validação do formulário.
    if (this.comTeste()) teste.enable();
    else teste.disable();
    if (this.salvando() || !conferir(this.form, this.raiz)) return;
    this.salvando.set(true);
    try {
      const { idioma, livroId } = this.form.getRawValue();
      this.ref.close(
        await this.servico.definirIdioma(this.d.aluno.id, {
          idioma,
          livroId: livroId!,
          teste: this.comTeste() ? teste.getRawValue() : null,
        }),
      );
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.salvando.set(false);
      teste.enable();
    }
  }
}
