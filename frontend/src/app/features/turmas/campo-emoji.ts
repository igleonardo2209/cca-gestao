import { Component, input } from '@angular/core';
import { FormControl } from '@angular/forms';
import { TranslocoDirective } from '@jsverse/transloco';
import { Campo } from '../../shared/campo';
import { EMOJIS } from './emoji';

/** Emoji da turma: um toque nas sugestões ou qualquer outro pelo teclado do aparelho. */
@Component({
  selector: 'cca-campo-emoji',
  imports: [Campo, TranslocoDirective],
  template: `
    <fieldset *transloco="let t">
      <legend>{{ t('turmas.emoji') }}</legend>
      <p class="suave">{{ t('turmas.emoji_ajuda') }}</p>
      <div class="opcoes">
        @for (e of emojis; track e) {
          <button
            type="button"
            [attr.aria-pressed]="controle().value === e"
            [attr.aria-label]="t('turmas.emoji_usar', { emoji: e })"
            (click)="escolher(e)"
          >
            {{ e }}
          </button>
        }
      </div>
      <cca-campo rotulo="turmas.emoji_outro" [maximo]="16" [controle]="controle()" />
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
    .opcoes {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(44px, 1fr));
      gap: 6px;
      margin-bottom: 16px;
    }
    button {
      min-height: 44px;
      padding: 0;
      font-size: 1.5rem;
      line-height: 1;
      color: inherit;
      background: var(--superficie);
      border: 1px solid var(--linha);
      border-radius: 8px;
      cursor: pointer;
    }
    button[aria-pressed='true'] {
      background: var(--realce);
      outline: 2px solid var(--primaria);
      outline-offset: -2px;
    }
    cca-campo {
      max-width: 260px;
    }
  `,
})
export class CampoEmoji {
  readonly controle = input.required<FormControl<string>>();
  protected readonly emojis = EMOJIS;

  /** Tocar de novo no escolhido tira o emoji. */
  protected escolher(e: string): void {
    const c = this.controle();
    c.setValue(c.value === e ? '' : e);
    c.markAsDirty();
  }
}
