import { Component, computed, ElementRef, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { TranslocoDirective } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { NotaPipe } from '../avaliacoes/nota';
import { Campo } from '../../shared/campo';
import { hojeIso, validaData } from '../../shared/formatos';
import { conferir } from '../../shared/formularios';
import { MAX_TEMA, ThematicClass, UnidadeThematic } from './modelos';
import { ThematicService } from './thematic.service';

export interface DadosJanelaThematic {
  /** Com ela, altera. */
  atual?: ThematicClass;
  /** Ou uma nova nesta turma. */
  turmaId?: number;
  unidades?: UnidadeThematic[];
}

/** O dia, o tema e as unidades que recebem a nota. Só fecha depois de salvar. */
@Component({
  imports: [
    Campo,
    MatButtonModule,
    MatDialogModule,
    NotaPipe,
    ReactiveFormsModule,
    TranslocoDirective,
  ],
  template: `
    <form *transloco="let t" [formGroup]="form" (ngSubmit)="salvar()" novalidate>
      <h2 mat-dialog-title>{{ t(d.atual ? 'thematic.editar_titulo' : 'thematic.marcar') }}</h2>
      <mat-dialog-content class="pilha">
        <cca-campo rotulo="thematic.data" tipo="date" [controle]="form.controls.data" />
        <cca-campo rotulo="thematic.tema" [maximo]="maxTema" [controle]="form.controls.tema" />
        @if (d.unidades?.length) {
          <fieldset>
            <legend>{{ t('thematic.unidades') }}</legend>
            <p class="suave">{{ t('thematic.unidades_ajuda') }}</p>
            <div class="turmas">
              @for (x of d.unidades; track x.prova) {
                <label class="opcao"
                  ><input
                    type="checkbox"
                    [checked]="provas().includes(x.prova)"
                    (change)="alternarUnidade(x.prova)"
                  /><span
                    >{{ x.prova }}
                    <span class="suave">{{ t('notas.ate', { n: x.pontos | nota }) }}</span></span
                  ></label
                >
              }
            </div>
            @if (comMedia().length) {
              <p class="aviso" role="status">
                {{ t('thematic.media', { unidades: comMedia().join(', ') }) }}
              </p>
            }
          </fieldset>
        } @else {
          <p class="suave">{{ t('thematic.sem_nota') }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-stroked-button type="button" mat-dialog-close>{{ t('acoes.cancelar') }}</button>
        <button mat-flat-button [disabled]="ocupado()">{{ t('thematic.salvar') }}</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    fieldset {
      display: grid;
      gap: 10px;
      min-width: 0;
      margin: 0;
      padding: 0;
      border: 0;
    }
    legend {
      padding: 0;
      font-weight: 600;
    }
    fieldset p {
      margin: 0;
    }
    .turmas {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 200px), 1fr));
      gap: 0 16px;
    }
    .aviso {
      padding: 10px 12px;
      border-radius: 8px;
      background: var(--realce);
    }
  `,
})
export class JanelaThematic {
  protected readonly d = inject<DadosJanelaThematic>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<JanelaThematic, boolean>>(MatDialogRef);
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly servico = inject(ThematicService);
  private readonly avisos = inject(AvisosService);
  protected readonly maxTema = MAX_TEMA;
  protected readonly ocupado = signal(false);
  protected readonly form = inject(FormBuilder).nonNullable.group({
    data: [this.d.atual?.data ?? hojeIso(), [Validators.required, validaData]],
    tema: [this.d.atual?.tema ?? ''],
  });
  protected readonly provas = signal<string[]>(this.d.atual?.provas ?? []);
  protected readonly comMedia = computed(() =>
    (this.d.unidades ?? [])
      .filter((x) => x.jaTemNota && this.provas().includes(x.prova))
      .map((x) => x.prova),
  );

  protected alternarUnidade(p: string): void {
    this.provas.update((l) => (l.includes(p) ? l.filter((x) => x !== p) : [...l, p]));
  }

  protected async salvar(): Promise<void> {
    if (this.ocupado() || !conferir(this.form, this.raiz)) return;
    this.ocupado.set(true);
    try {
      const { data, tema } = this.form.getRawValue();
      const provas = this.provas();
      if (this.d.atual) await this.servico.editar(this.d.atual.id, { data, tema, provas });
      else await this.servico.marcar({ tema, provas, itens: [{ turmaId: this.d.turmaId!, data }] });
      this.avisos.sucesso('thematic.salva');
      this.ref.close(true);
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupado.set(false);
    }
  }
}
