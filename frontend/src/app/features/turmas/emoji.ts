import { AbstractControl, ValidationErrors } from '@angular/forms';

/** Sugestões para a turma. A pessoa também pode usar qualquer outro emoji do teclado. */
export const EMOJIS = [
  ...['🦅', '🦁', '🐯', '🐺', '🦊', '🐻', '🐼', '🐸', '🐬', '🦈', '🐙', '🦉'],
  ...['🐝', '🦋', '🐢', '🦖', '🚀', '⭐', '⚡', '🔥', '🌈', '🌻', '🌎', '🎸'],
  ...['🎨', '🏆', '👑', '💎', '🎯', '⚽', '🏀', '🍀'],
];

/** Vazio ou exatamente um emoji, contando como um só os compostos, como bandeiras. */
export function emojiValido(v: string): boolean {
  if (!v) return true;
  const partes = [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(v)];
  return partes.length === 1 && /\p{Extended_Pictographic}|\p{RI}{2}|\u20e3/u.test(v);
}
export const validaEmoji = (c: AbstractControl<string>): ValidationErrors | null =>
  emojiValido(c.value.trim()) ? null : { emoji: true };
