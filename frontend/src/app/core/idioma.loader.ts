import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Translation, TranslocoLoader } from '@jsverse/transloco';

@Injectable({ providedIn: 'root' })
export class IdiomaLoader implements TranslocoLoader {
  private readonly http = inject(HttpClient);

  getTranslation(idioma: string) {
    return this.http.get<Translation>(`/i18n/${idioma}.json`);
  }
}
