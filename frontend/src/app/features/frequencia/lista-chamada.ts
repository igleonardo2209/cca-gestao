import { Component, input } from '@angular/core';
import {
  AbstractControl,
  FormArray,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { TranslocoDirective } from '@jsverse/transloco';
import { Avatar } from '../../shared/avatar';
import { Campo } from '../../shared/campo';
import { Presenca, PresencaAluno, SITUACOES } from './modelos';

function justificativaSeJustificada(g: AbstractControl): ValidationErrors | null {
  const [s, j] = [g.get('situacao')!.value, g.get('justificativa')!];
  j.setErrors(s === 'JUSTIFICADO' && !j.value.trim() ? { required: true } : null);
  return null;
}
export const grupoPresenca = (fb: FormBuilder, a: PresencaAluno) =>
  fb.group(
    {
      alunoId: fb.nonNullable.control(a.id),
      nome: fb.nonNullable.control(a.nome),
      foto: fb.nonNullable.control(a.foto),
      situacao: fb.control<Presenca | null>(a.situacao, Validators.required),
      justificativa: fb.nonNullable.control(a.justificativa),
    },
    { validators: justificativaSeJustificada },
  );
export type GrupoPresenca = ReturnType<typeof grupoPresenca>;

/** Presente, ausente ou justificado, um toque por aluno. */
@Component({
  selector: 'cca-lista-chamada',
  imports: [Avatar, Campo, MatButtonModule, ReactiveFormsModule, TranslocoDirective],
  template: `
    <div class="pilha" *transloco="let t">
      <div>
        <button mat-stroked-button type="button" (click)="todosPresentes()">
          {{ t('frequencia.todos_presentes') }}
        </button>
      </div>
      <div class="itens">
        @for (g of lista().controls; track g) {
          @let c = g.controls;
          <!-- Não é fieldset: o Safari desenha a legenda em cima da borda. -->
          <div class="aluno" role="group" [attr.aria-labelledby]="'aluno-' + c.alunoId.value">
            <span class="pessoa">
              <cca-avatar
                [nome]="c.nome.value"
                dono="alunos"
                [id]="c.alunoId.value"
                [foto]="c.foto.value"
              />
              <strong [id]="'aluno-' + c.alunoId.value">{{ c.nome.value }}</strong>
            </span>
            <div class="opcoes">
              @for (s of situacoes; track s) {
                <label class="opcao" [class]="s" [class.marcada]="c.situacao.value === s">
                  <input
                    type="radio"
                    [name]="'presenca-' + c.alunoId.value"
                    [value]="s"
                    [formControl]="c.situacao"
                  />
                  {{ t('presenca.' + s) }}
                </label>
              }
            </div>
            @if (c.situacao.touched && c.situacao.invalid) {
              <p class="erro">{{ t('frequencia.marque') }}</p>
            }
            @if (c.situacao.value === 'JUSTIFICADO') {
              <cca-campo
                rotulo="frequencia.justificativa"
                [maximo]="200"
                [controle]="c.justificativa"
              />
            }
          </div>
        }
      </div>
    </div>
  `,
  styles: `
    .aluno {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 4px 16px;
      align-items: center;
      padding: 10px 0;
      border-top: 1px solid var(--linha);
    }
    .aluno strong {
      overflow-wrap: anywhere;
    }
    .opcoes {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .opcao {
      padding: 0 12px;
      border: 1px solid var(--contorno);
      border-radius: 8px;
      font-size: 0.9375rem;
    }
    .marcada {
      font-weight: 600;
      color: var(--cor);
      border-color: var(--cor);
      box-shadow: inset 0 0 0 1px var(--cor);
    }
    .opcao input {
      margin: 0;
      accent-color: var(--cor, var(--primaria));
    }
    .PRESENTE {
      --cor: var(--sucesso);
    }
    .AUSENTE {
      --cor: var(--erro);
    }
    .JUSTIFICADO {
      --cor: var(--aviso);
    }
    .erro,
    cca-campo {
      grid-column: 1 / -1;
    }
    cca-campo {
      margin-top: 8px;
    }
    @media (max-width: 767px) {
      .aluno {
        grid-template-columns: minmax(0, 1fr);
      }
      .opcoes {
        gap: 6px;
      }
      .opcao {
        flex: 1 1 auto;
        gap: 4px;
        padding: 0 6px;
        font-size: 0.8125rem;
      }
      .opcao input {
        width: 1rem;
        height: 1rem;
      }
    }
  `,
})
export class ListaChamada {
  readonly lista = input.required<FormArray<GrupoPresenca>>();
  protected readonly situacoes = SITUACOES;

  protected todosPresentes(): void {
    for (const g of this.lista().controls) g.patchValue({ situacao: 'PRESENTE' });
    this.lista().markAsDirty();
  }
}
