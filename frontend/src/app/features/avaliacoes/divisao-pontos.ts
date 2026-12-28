import {
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormArray, FormBuilder, FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { TranslocoDirective } from '@jsverse/transloco';
import { conferir } from '../../shared/formularios';
import { Divisao, ParteDaDivisao } from './modelos';
import { lerNota, NotaPipe, validaNota } from './nota';

const arredondar = (v: number) => Math.round(v * 100) / 100;

/** O professor reparte entre os critérios livres o que falta para a prova somar 100. */
@Component({
  selector: 'cca-divisao-pontos',
  imports: [MatButtonModule, NotaPipe, ReactiveFormsModule, TranslocoDirective],
  template: `
    @let d = divisao();
    <section class="cartao pilha" *transloco="let t">
      <div class="topo">
        <h2>{{ t('notas.divisao') }}</h2>
        @if (podeLancar() && d.podeMudar && !editando()) {
          <button mat-stroked-button type="button" (click)="mudando.set(true)">
            {{ t('notas.divisao_mudar') }}
          </button>
        }
      </div>
      @if (editando()) {
        <p class="suave">
          {{ t('notas.divisao_ajuda', { fixos: d.fixos | nota, resto: resto() | nota }) }}
        </p>
        <form class="pilha" [formGroup]="form" (ngSubmit)="enviar()" novalidate>
          <div class="partes" formArrayName="partes">
            @for (p of d.partes; track p.criterio; let i = $index) {
              @let c = form.controls.partes.at(i);
              <label [class.invalida]="c.touched && c.invalid">
                <span class="nome">{{ p.criterio }}</span>
                <input
                  type="text"
                  inputmode="decimal"
                  autocomplete="off"
                  maxlength="7"
                  [formControlName]="i"
                  [attr.aria-invalid]="c.touched && c.invalid"
                />
                @if (c.touched && c.invalid) {
                  <span class="erro">{{ t('notas.divisao_faixa', { n: resto() | nota }) }}</span>
                }
              </label>
            }
          </div>
          <p class="soma" role="status">
            <strong class="numero">{{
              t('notas.divisao_total', { total: (100 - falta() | nota) })
            }}</strong>
            <span [class.erro]="falta() < 0">{{
              falta() === 0
                ? t('notas.divisao_certa')
                : t(falta() > 0 ? 'notas.divisao_falta' : 'notas.divisao_passou', {
                    n: (falta() < 0 ? -falta() : falta()) | nota,
                  })
            }}</span>
          </p>
          <div class="acoes">
            <button mat-flat-button [disabled]="ocupado() || falta() !== 0">
              {{ t('notas.divisao_salvar') }}
            </button>
            @if (!d.pendente) {
              <button mat-stroked-button type="button" (click)="desistir()">
                {{ t('acoes.cancelar') }}
              </button>
            }
          </div>
        </form>
      } @else if (d.pendente) {
        <p>{{ t('notas.divisao_pendente') }}</p>
      } @else {
        <ul>
          @for (p of d.partes; track p.criterio) {
            <li>
              {{ p.criterio }} <strong class="numero">{{ p.pontos | nota }}</strong>
            </li>
          }
        </ul>
        @if (podeLancar() && !d.podeMudar) {
          <p class="suave">{{ t('notas.divisao_presa') }}</p>
        }
      }
    </section>
  `,
  styles: `
    .partes {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 140px), 1fr));
      gap: 12px;
    }
    label {
      display: grid;
      align-content: start;
      gap: 4px;
      font-size: 0.875rem;
    }
    .nome {
      font-weight: 600;
    }
    input {
      box-sizing: border-box;
      width: 100%;
      min-height: 44px;
      padding: 8px 12px;
      border: 1px solid var(--contorno);
      border-radius: 8px;
      background: var(--superficie);
      color: var(--texto);
      font: inherit;
      font-size: 1rem;
      font-variant-numeric: tabular-nums;
    }
    .invalida input {
      border-color: var(--erro);
    }
    .soma {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 12px;
    }
    ul {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li {
      padding: 6px 12px;
      border-radius: 8px;
      background: var(--realce);
    }
  `,
})
export class DivisaoPontos {
  private readonly fb = inject(FormBuilder);
  private readonly formato = new NotaPipe();
  readonly divisao = input.required<Divisao>();
  readonly podeLancar = input.required<boolean>();
  readonly ocupado = input(false);
  readonly dividir = output<ParteDaDivisao[]>();

  protected readonly mudando = signal(false);
  protected readonly editando = computed(
    () => this.podeLancar() && (this.divisao().pendente || this.mudando()),
  );
  protected readonly resto = computed(() => arredondar(100 - this.divisao().fixos));
  readonly form = this.fb.group({ partes: this.fb.array<FormControl<string>>([]) });
  private readonly valores = toSignal(this.form.valueChanges, { initialValue: this.form.value });
  protected readonly falta = computed(() =>
    arredondar((this.valores().partes ?? []).reduce((s, v) => s - (lerNota(v) || 0), this.resto())),
  );

  constructor() {
    effect(() => {
      this.divisao();
      untracked(() => this.desistir());
    });
  }
  protected desistir(): void {
    const partes: FormArray<FormControl<string>> = this.form.controls.partes;
    partes.clear({ emitEvent: false });
    for (const p of this.divisao().partes)
      partes.push(
        this.fb.nonNullable.control(p.pontos === null ? '' : this.formato.transform(p.pontos), [
          validaNota(this.resto()),
        ]),
        { emitEvent: false },
      );
    this.form.updateValueAndValidity();
    this.form.markAsPristine();
    this.mudando.set(false);
  }
  protected enviar(): void {
    if (!conferir(this.form) || this.falta() !== 0) return;
    this.dividir.emit(
      this.divisao().partes.map((p, i) => ({
        criterio: p.criterio,
        pontos: lerNota(this.form.controls.partes.at(i).value) ?? 0,
      })),
    );
  }
}
