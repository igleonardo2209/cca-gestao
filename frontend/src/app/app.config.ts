import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  ErrorHandler,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import {
  provideRouter,
  withComponentInputBinding,
  withNavigationErrorHandler,
} from '@angular/router';
import { provideTransloco } from '@jsverse/transloco';
import { routes } from './app.routes';
import { ambiente } from './config/ambiente';
import { errosInterceptor } from './core/erros';
import { IdiomaLoader } from './core/idioma.loader';
import { PreferenciasService } from './core/preferencias.service';
import { RegistroDeErros } from './core/registro-de-erros';
import { abrirVersaoNova } from './core/versao-nova';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    { provide: ErrorHandler, useClass: RegistroDeErros },
    provideRouter(
      routes,
      withComponentInputBinding(),
      withNavigationErrorHandler((e) => void abrirVersaoNova(e)),
    ),
    provideHttpClient(withInterceptors([errosInterceptor, ...ambiente.interceptors])),
    provideTransloco({
      config: {
        availableLangs: ['pt-BR', 'en', 'es'],
        defaultLang: 'pt-BR',
        reRenderOnLangChange: true,
        prodMode: !ambiente.demonstracao,
      },
      loader: IdiomaLoader,
    }),
    provideAppInitializer(() => void inject(PreferenciasService)),
  ],
};
