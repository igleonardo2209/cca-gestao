import { DOCUMENT, inject, Injectable, signal } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { Preferencias, PREFERENCIAS_PADRAO } from './modelos';

const CHAVE = 'cca.preferencias';

/**
 * Aplica as preferências na página. A cópia no navegador só serve para a tela de login;
 * depois de entrar valem as do usuário, guardadas na API (ver SessaoService).
 */
@Injectable({ providedIn: 'root' })
export class PreferenciasService {
  private readonly documento = inject(DOCUMENT);
  private readonly transloco = inject(TranslocoService);
  private readonly estado = signal<Preferencias>(this.ler());
  readonly atual = this.estado.asReadonly();

  constructor() {
    this.aplicar(this.estado());
  }

  aplicar(p: Preferencias): void {
    this.estado.set(p);
    const html = this.documento.documentElement;
    html.lang = p.idioma;
    html.style.fontSize = `${p.tamanhoTexto}%`;
    html.classList.toggle('escuro', p.tema === 'escuro');
    this.transloco.setActiveLang(p.idioma);
    try {
      localStorage.setItem(CHAVE, JSON.stringify(p));
    } catch {
      // Armazenamento bloqueado pelo navegador: a preferência vale só nesta página.
    }
  }

  private ler(): Preferencias {
    try {
      return { ...PREFERENCIAS_PADRAO, ...JSON.parse(localStorage.getItem(CHAVE) ?? '{}') };
    } catch {
      return PREFERENCIAS_PADRAO;
    }
  }
}
