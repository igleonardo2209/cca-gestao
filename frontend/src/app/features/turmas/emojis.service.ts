import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { desenhaEmoji, Emoji, EmojiGravado, prepararEmojis } from './emoji';

/** Lista completa, baixada só quando alguém abre a escolha de emoji. */
@Injectable({ providedIn: 'root' })
export class EmojisService {
  private readonly http = inject(HttpClient);
  private readonly prontos = new Map<string, Emoji[]>();

  async lista(idioma: string): Promise<Emoji[]> {
    const pronta = this.prontos.get(idioma);
    if (pronta) return pronta;
    const gravados = await firstValueFrom(this.http.get<EmojiGravado[]>(`/emojis/${idioma}.json`));
    // A medida do que o aparelho desenha precisa da mesma fonte que a tela usa. Sem ela, segue.
    await document.fonts?.load('16px Bandeiras', '🇧🇷').catch(() => undefined);
    const lista = prepararEmojis(gravados, idioma, desenhaEmoji);
    this.prontos.set(idioma, lista);
    return lista;
  }
}
