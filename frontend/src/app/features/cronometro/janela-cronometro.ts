import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { TranslocoDirective } from '@jsverse/transloco';
import {
  mdiAccountGroupOutline,
  mdiClipboardTextOutline,
  mdiCoffeeOutline,
  mdiPlay,
  mdiVolumeHigh,
} from '@mdi/js';
import { Campo } from '../../shared/campo';
import { Icone } from '../../shared/icone';
import { marcarAlarme } from './alarme';
import { Contagem } from './contagem';
import { relogio } from './tempo';

const numero = (maximo: number, valor: number) =>
  new FormControl<number | null>(valor, [
    Validators.min(0),
    Validators.max(maximo),
    Validators.pattern(/^\d*$/),
  ]);

/** Cronômetro para o intervalo e para as atividades, aberto de dentro da aula (D133). Nada é gravado. */
@Component({
  imports: [
    Campo,
    Contagem,
    Icone,
    MatButtonModule,
    MatDialogModule,
    ReactiveFormsModule,
    TranslocoDirective,
  ],
  template: `
    <form *transloco="let t" [formGroup]="form" (ngSubmit)="iniciar()">
      <h2 mat-dialog-title>{{ t('cronometro.titulo') }}</h2>
      <mat-dialog-content class="pilha">
        <div class="mostrador" aria-hidden="true">
          <img src="marca/aguia.webp" alt="" />
          <span>{{ mostrador() }}</span>
        </div>
        <div class="volume">
          <p class="suave">{{ t('cronometro.dica') }}</p>
          <button mat-stroked-button type="button" (click)="ouvir()">
            <cca-icone [desenho]="icones.som" />
            {{ t('cronometro.ouvir') }}
          </button>
        </div>
        <fieldset class="limpo">
          <legend>{{ t('cronometro.para_que') }}</legend>
          <div class="opcoes tres">
            @for (n of nomes; track n.id) {
              @let nome = t('cronometro.' + n.id);
              <button
                mat-stroked-button
                type="button"
                [attr.aria-pressed]="valor().nome === nome"
                (click)="form.controls.nome.setValue(nome)"
              >
                <cca-icone [desenho]="n.icone" />
                {{ nome }}
              </button>
            }
          </div>
          <cca-campo rotulo="cronometro.nome" [controle]="form.controls.nome" [maximo]="60" />
        </fieldset>
        <fieldset class="limpo">
          <legend>{{ t('cronometro.quanto') }}</legend>
          <div class="opcoes">
            @for (m of minutos; track m) {
              <button
                mat-stroked-button
                type="button"
                [attr.aria-pressed]="total() === m * 60"
                (click)="form.patchValue({ minutos: m, segundos: 0 })"
              >
                {{ t('cronometro.min', { n: m }) }}
              </button>
            }
          </div>
          <div class="tempo">
            <cca-campo
              rotulo="cronometro.minutos"
              tipo="number"
              [controle]="form.controls.minutos"
            />
            <cca-campo
              rotulo="cronometro.segundos"
              tipo="number"
              [controle]="form.controls.segundos"
            />
          </div>
        </fieldset>
        @if (contando(); as audio) {
          <cca-contagem
            [segundos]="total()"
            [nome]="valor().nome!.trim()"
            [audio]="audio"
            (fechar)="ref.close()"
          />
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-stroked-button type="button" mat-dialog-close>{{ t('acoes.cancelar') }}</button>
        <button mat-flat-button [disabled]="form.invalid || !total()">
          <cca-icone [desenho]="icones.iniciar" />
          {{ t('cronometro.iniciar') }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    /* Os botões de baixo ficam sempre à vista, até no celular deitado. */
    mat-dialog-content {
      max-height: calc(100dvh - 170px);
    }
    .volume {
      display: flex;
      gap: 12px;
      align-items: center;
    }
    .volume p {
      flex: 1;
      margin: 0;
    }
    .volume button {
      flex: none;
    }
    mat-dialog-actions {
      gap: 8px;
    }
    mat-dialog-actions button {
      margin: 0;
    }
    /* O mesmo azul da contagem, para mostrar o que vem. */
    .mostrador {
      position: relative;
      display: grid;
      place-items: center;
      height: 104px;
      overflow: hidden;
      border-radius: 14px;
      background:
        radial-gradient(circle at 100% 100%, #cb0a2088, transparent 45%),
        radial-gradient(circle at 50% 45%, #1b49b5, #040b2a 85%);
      color: #fff;
      font-size: 3.75rem;
      font-weight: 800;
      line-height: 1;
      letter-spacing: -0.03em;
    }
    .mostrador img {
      position: absolute;
      width: 300px;
      height: auto;
      opacity: 0.08;
    }
    .mostrador span {
      position: relative;
      text-shadow: 0 2px 10px rgb(0 0 0 / 40%);
    }
    .opcoes {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 8px;
      margin: 8px 0 16px;
    }
    .opcoes button {
      min-width: 0;
      padding-inline: 4px;
      white-space: nowrap;
    }
    .tres {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
    @media (max-width: 479px) {
      .volume {
        flex-direction: column;
        align-items: stretch;
      }
      mat-dialog-actions {
        flex-wrap: nowrap;
      }
      mat-dialog-actions button {
        flex: auto;
        padding-inline: 12px;
        white-space: nowrap;
      }
      .tres cca-icone {
        display: none;
      }
    }
    @media (max-height: 480px) {
      .mostrador {
        display: none;
      }
    }
    .tempo {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
    }
    .opcoes [aria-pressed='true'] {
      border-color: var(--azul);
      background: var(--azul-selo);
    }
    cca-icone {
      display: inline-block;
      margin-right: 6px;
      vertical-align: middle;
    }
  `,
})
export class JanelaCronometro {
  protected readonly ref = inject<MatDialogRef<JanelaCronometro>>(MatDialogRef);
  protected readonly icones = { iniciar: mdiPlay, som: mdiVolumeHigh };
  protected readonly nomes = [
    { id: 'intervalo', icone: mdiCoffeeOutline },
    { id: 'atividade', icone: mdiAccountGroupOutline },
    { id: 'prova', icone: mdiClipboardTextOutline },
  ];
  protected readonly minutos = [1, 3, 5, 10, 15, 20, 30, 45];
  protected readonly form = new FormGroup({
    nome: new FormControl('', { nonNullable: true }),
    minutos: numero(180, 15),
    segundos: numero(59, 0),
  });
  protected readonly valor = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  });
  protected readonly total = computed(
    () => Number(this.valor().minutos ?? 0) * 60 + Number(this.valor().segundos ?? 0),
  );
  /** Como vai aparecer ao iniciar. */
  protected readonly mostrador = computed(() => relogio(this.form.valid ? this.total() : 0));
  /** O áudio da contagem aberta; `null` quando não há nenhuma. */
  protected readonly contando = signal<AudioContext | null>(null);
  private contexto?: AudioContext;
  private calarTeste?: () => void;

  constructor() {
    inject(DestroyRef).onDestroy(() => void this.contexto?.close());
  }

  /** Criado no toque da pessoa: é a única hora em que o navegador libera o som. */
  private audio(): AudioContext {
    this.contexto ??= new AudioContext();
    void this.contexto.resume().catch(() => undefined);
    this.calarTeste?.();
    return this.contexto;
  }
  protected iniciar(): void {
    if (this.form.invalid || !this.total()) return;
    // Um Esc ou um toque fora não pode encerrar a contagem.
    this.ref.disableClose = true;
    this.contando.set(this.audio());
  }
  protected ouvir(): void {
    this.calarTeste = marcarAlarme(this.audio(), 0, 2);
  }
}
