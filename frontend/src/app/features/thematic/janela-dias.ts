import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, ElementRef, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslocoDirective } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { Campo } from '../../shared/campo';
import { DataLocalPipe, simplificar, validaData } from '../../shared/formatos';
import { conferir } from '../../shared/formularios';
import { Dia } from '../planejamento/dia';
import { DiaThematic, MAX_TEMA, TurmaThematic } from './modelos';
import { ThematicService } from './thematic.service';

interface Opcao {
  turma: TurmaThematic;
  /** Dias escolhidos em que ela tem aula. */
  datas: string[];
}

/** Um ou mais dias para várias turmas. Cada turma recebe a Thematic Class em um deles. */
@Component({
  imports: [
    Campo,
    DataLocalPipe,
    Dia,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    NgTemplateOutlet,
    ReactiveFormsModule,
    TranslocoDirective,
  ],
  template: `
    <form *transloco="let t" [formGroup]="form" (ngSubmit)="salvar()" novalidate>
      <h2 mat-dialog-title>{{ t('thematic.definir') }}</h2>
      <mat-dialog-content class="pilha">
        <fieldset>
          <legend>{{ t('thematic.datas') }}</legend>
          <div class="nova">
            <cca-campo
              rotulo="thematic.data"
              tipo="date"
              [controle]="form.controls.data"
              (keydown.enter)="$event.preventDefault(); adicionar()"
            />
            <button mat-stroked-button type="button" [disabled]="ocupado()" (click)="adicionar()">
              {{ t('thematic.adicionar_data') }}
            </button>
          </div>
          <ul class="itens" aria-live="polite">
            @for (x of dias(); track x.data) {
              <li>
                <div class="dia">
                  <cca-dia [data]="x.data" aria-hidden="true" />
                  <div>
                    <strong>{{ x.data | dataLocal }}</strong>
                    <span class="suave">{{ t('thematic.com_aula', { n: comAula(x) }) }}</span>
                    @if (x.jaMarcadas.length) {
                      <span class="suave">{{
                        t('thematic.ja_marcadas', { nomes: nomes(x.jaMarcadas) })
                      }}</span>
                    }
                  </div>
                </div>
                <button
                  mat-button
                  type="button"
                  (click)="tirar(x.data)"
                  [attr.aria-label]="t('thematic.tirar') + ': ' + (x.data | dataLocal)"
                >
                  {{ t('thematic.tirar') }}
                </button>
              </li>
            }
          </ul>
          @if (tentou() && !dias().length) {
            <p class="erro" role="alert">{{ t('thematic.sem_data') }}</p>
          }
        </fieldset>
        <cca-campo rotulo="thematic.tema" [maximo]="maxTema" [controle]="form.controls.tema" />

        @if (dias().length) {
          <fieldset>
            <legend>{{ t('thematic.turmas_com_aula') }}</legend>
            <p class="suave" aria-live="polite">
              {{ t('thematic.escolhidas', { n: marcadas().length }) }}
            </p>
            <mat-form-field appearance="outline" subscriptSizing="dynamic">
              <mat-label>{{ t('thematic.buscar_turma') }}</mat-label>
              <input
                matInput
                type="search"
                autocomplete="off"
                [value]="busca()"
                (input)="busca.set($any($event.target).value)"
                (keydown.enter)="$event.preventDefault()"
              />
            </mat-form-field>
            @if (achadas().length) {
              <div class="acoes">
                <button mat-stroked-button type="button" (click)="todas()">
                  {{ t(faltam() ? 'thematic.marcar_todas' : 'thematic.desmarcar_todas') }}
                </button>
              </div>
              @if (comEscolha()) {
                <p class="aviso">{{ t('thematic.escolha_a_data', { n: comEscolha() }) }}</p>
              }
              <ng-container
                [ngTemplateOutlet]="lista"
                [ngTemplateOutletContext]="{ $implicit: achadas() }"
              />
            } @else {
              <p class="suave">
                {{
                  busca() ? t('tabela.nada', { termo: busca() }) : t('thematic.nenhuma_com_aula')
                }}
              </p>
            }
            @if (semHorario().length) {
              <details>
                <summary>{{ t('thematic.sem_horario', { n: semHorario().length }) }}</summary>
                <p class="suave">{{ t('thematic.sem_horario_ajuda') }}</p>
                <ng-container
                  [ngTemplateOutlet]="lista"
                  [ngTemplateOutletContext]="{ $implicit: semHorario() }"
                />
              </details>
            }
            @if (tentou() && !marcadas().length) {
              <p class="erro" role="alert">{{ t('calendario.escolha_turma') }}</p>
            }
            <p class="suave">{{ t('thematic.unidade_depois') }}</p>
          </fieldset>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-stroked-button type="button" mat-dialog-close>{{ t('acoes.cancelar') }}</button>
        <button mat-flat-button [disabled]="ocupado()">{{ t('thematic.salvar') }}</button>
      </mat-dialog-actions>

      <ng-template #lista let-opcoes>
        <ul class="itens">
          @for (x of $any(opcoes); track x.turma.id) {
            <li>
              <label class="opcao"
                ><input
                  type="checkbox"
                  [checked]="ids().includes(x.turma.id)"
                  (change)="alternar(x.turma.id)"
                /><span
                  ><span aria-hidden="true">{{ x.turma.emoji }}</span> {{ x.turma.nome }}</span
                ></label
              >
              @if (x.datas.length > 1 && ids().includes(x.turma.id)) {
                <mat-form-field class="qual" appearance="outline" subscriptSizing="dynamic">
                  <mat-label>{{ t('thematic.qual_data') }}</mat-label>
                  <select
                    matNativeControl
                    [attr.aria-label]="t('thematic.qual_data') + ': ' + x.turma.nome"
                    (change)="escolher(x.turma.id, $any($event.target).value)"
                  >
                    @for (d of x.datas; track d) {
                      <option [value]="d" [selected]="d === dataDe(x)">{{ d | dataLocal }}</option>
                    }
                  </select>
                </mat-form-field>
              } @else {
                <span class="suave numero">
                  @for (d of x.datas; track d; let ultima = $last) {
                    {{ d | dataLocal }}{{ ultima ? '' : ' · ' }}
                  }
                </span>
              }
            </li>
          }
        </ul>
      </ng-template>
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
      padding: 0 0 10px;
      font-weight: 600;
    }
    p {
      margin: 0;
    }
    .nova {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 12px;
      align-items: start;
    }
    .nova button {
      min-height: 56px;
    }
    .dia {
      display: flex;
      gap: 14px;
      align-items: center;
    }
    .dia .suave {
      display: block;
    }
    .aviso {
      padding: 10px 12px;
      border-radius: 8px;
      background: var(--realce);
      color: var(--texto);
    }
    .qual {
      width: 170px !important;
    }
    summary {
      display: flex;
      align-items: center;
      min-height: 44px;
      font-weight: 600;
      cursor: pointer;
    }
  `,
})
export class JanelaDias {
  private readonly turmas = inject<TurmaThematic[]>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<JanelaDias, boolean>>(MatDialogRef);
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly servico = inject(ThematicService);
  private readonly avisos = inject(AvisosService);
  protected readonly maxTema = MAX_TEMA;
  protected readonly ocupado = signal(false);
  protected readonly tentou = signal(false);
  protected readonly form = inject(FormBuilder).nonNullable.group({
    data: ['', validaData],
    tema: [''],
  });
  protected readonly dias = signal<DiaThematic[]>([]);
  protected readonly ids = signal<number[]>([]);
  /** O dia de quem tem aula em mais de um. Sem escolha, vale o primeiro. */
  private readonly datas = signal<Record<number, string>>({});
  protected readonly busca = signal('');

  private readonly opcoes = computed<Opcao[]>(() =>
    this.turmas
      .map((turma) => ({
        turma,
        datas: this.dias()
          .filter((d) => d.turmaIds.includes(turma.id))
          .map((d) => d.data),
      }))
      .filter((x) => x.datas.length),
  );
  private readonly vistas = computed(() => {
    const termo = simplificar(this.busca().trim());
    return this.opcoes().filter((x) =>
      simplificar(`${x.turma.nome} ${x.turma.idioma}`).includes(termo),
    );
  });
  protected readonly achadas = computed(() => this.vistas().filter((x) => !x.turma.semHorario));
  protected readonly semHorario = computed(() => this.vistas().filter((x) => x.turma.semHorario));
  protected readonly marcadas = computed(() =>
    this.opcoes().filter((x) => this.ids().includes(x.turma.id)),
  );
  protected readonly comEscolha = computed(
    () => this.marcadas().filter((x) => x.datas.length > 1).length,
  );
  protected readonly faltam = computed(() =>
    this.achadas().some((x) => !this.ids().includes(x.turma.id)),
  );

  protected dataDe(x: Opcao): string {
    const escolhida = this.datas()[x.turma.id];
    return x.datas.includes(escolhida) ? escolhida : x.datas[0];
  }
  protected comAula(d: DiaThematic): number {
    return this.turmas.filter((t) => !t.semHorario && d.turmaIds.includes(t.id)).length;
  }
  protected nomes(ids: number[]): string {
    return this.turmas
      .filter((t) => ids.includes(t.id))
      .map((t) => t.nome)
      .join(', ');
  }
  protected escolher(id: number, data: string): void {
    this.datas.update((d) => ({ ...d, [id]: data }));
  }
  protected alternar(id: number): void {
    this.ids.update((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  }
  /** Só as que a busca mostra: as outras escolhidas continuam. */
  protected todas(): void {
    const vistas = this.achadas().map((x) => x.turma.id);
    this.ids.update((l) =>
      this.faltam() ? [...new Set([...l, ...vistas])] : l.filter((id) => !vistas.includes(id)),
    );
  }

  protected async adicionar(): Promise<void> {
    const { data } = this.form.controls;
    data.markAsTouched();
    if (this.ocupado() || !data.value || data.invalid) return;
    await this.executar(async () => {
      if (!this.dias().some((d) => d.data === data.value)) {
        const dia = await this.servico.dia(data.value);
        this.dias.update((l) => [...l, dia].sort((x, y) => x.data.localeCompare(y.data)));
      }
      data.reset('');
    });
  }
  protected tirar(data: string): void {
    this.dias.update((l) => l.filter((d) => d.data !== data));
  }

  protected async salvar(): Promise<void> {
    if (this.ocupado() || !conferir(this.form, this.raiz)) return;
    // Uma data digitada e não adicionada entra na lista, para a pessoa escolher as turmas dela.
    if (this.form.controls.data.value) return this.adicionar();
    this.tentou.set(true);
    if (!this.marcadas().length) return;
    await this.executar(async () => {
      await this.servico.marcar({
        tema: this.form.getRawValue().tema,
        provas: [],
        itens: this.marcadas().map((x) => ({ turmaId: x.turma.id, data: this.dataDe(x) })),
      });
      this.avisos.sucesso('thematic.salva');
      this.ref.close(true);
    });
  }
  private async executar(acao: () => Promise<void>): Promise<void> {
    this.ocupado.set(true);
    try {
      await acao();
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupado.set(false);
    }
  }
}
