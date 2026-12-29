import { ChangeDetectorRef, Component, effect, inject, input } from '@angular/core';
import { FormControl } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { TranslocoDirective } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { JanelaEmoji } from './janela-emoji';

/** Emoji da turma: mostra o escolhido e abre a lista com todas as bandeiras e emojis. */
@Component({
  selector: 'cca-campo-emoji',
  imports: [MatButtonModule, TranslocoDirective],
  template: `
    <fieldset *transloco="let t">
      <legend>{{ t('turmas.emoji') }}</legend>
      <p class="suave">{{ t('turmas.emoji_ajuda') }}</p>
      <div class="linha">
        @if (controle().value; as e) {
          <span
            class="previa"
            role="img"
            [attr.aria-label]="t('turmas.emoji_atual', { emoji: e })"
            >{{ e }}</span
          >
        } @else {
          <span class="previa vazia" aria-hidden="true"></span>
        }
        <button type="button" mat-stroked-button (click)="abrir()">
          {{ t(controle().value ? 'turmas.emoji_trocar' : 'turmas.emoji_escolher') }}
        </button>
        @if (controle().value) {
          <button type="button" mat-button (click)="mudar('')">
            {{ t('turmas.emoji_tirar') }}
          </button>
        }
      </div>
    </fieldset>
  `,
  styles: `
    fieldset {
      border: 0;
      margin: 0;
      padding: 0;
      min-width: 0;
    }
    legend {
      padding: 0;
      font-weight: 600;
    }
    p {
      margin: 4px 0 12px;
    }
    .linha {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px;
    }
    .previa {
      display: grid;
      place-items: center;
      width: 60px;
      height: 60px;
      font-size: 2rem;
      line-height: 1;
      background: var(--azul-selo);
      border-radius: 12px;
    }
    .vazia {
      background: none;
      border: 2px dashed var(--contorno);
    }
  `,
})
export class CampoEmoji {
  private readonly janela = inject(MatDialog);
  readonly controle = input.required<FormControl<string>>();

  constructor() {
    const tela = inject(ChangeDetectorRef);
    // Trocar o valor do formulário não avisa a tela sozinho.
    effect((limpar) => {
      const s = this.controle().valueChanges.subscribe(() => tela.markForCheck());
      limpar(() => s.unsubscribe());
    });
  }

  protected async abrir(): Promise<void> {
    const ref = this.janela.open<JanelaEmoji, string, string>(JanelaEmoji, {
      data: this.controle().value,
      width: '560px',
      maxWidth: '95vw',
      // No celular, focar a busca abriria o teclado por cima da lista.
      autoFocus: 'dialog',
    });
    const novo = await firstValueFrom(ref.afterClosed());
    if (novo) this.mudar(novo);
  }
  protected mudar(e: string): void {
    this.controle().setValue(e);
    this.controle().markAsDirty();
  }
}
