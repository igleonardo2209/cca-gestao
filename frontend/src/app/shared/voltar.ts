import { Component, computed, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { NavigationEnd, Router } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { mdiArrowLeft } from '@mdi/js';
import { filter } from 'rxjs';
import { TutorialService } from '../features/tutorial/tutorial';
import { Icone } from './icone';

const INICIO = '/dashboard';
const LIMITE = 50;
const caminho = (url: string) => url.split(/[?#]/)[0];

/**
 * As páginas por onde a pessoa passou desde que entrou. Vive com a moldura da aplicação: quem sai da
 * conta não deixa o caminho para a próxima pessoa. Não vai para o navegador, porque o endereço pode
 * ter o que foi pesquisado.
 */
@Injectable()
export class PaginasVisitadas {
  private readonly router = inject(Router);
  private readonly tutorial = inject(TutorialService);
  private readonly visitadas = signal<string[]>([]);
  private readonly atual = signal(caminho(this.router.url));

  /** A última página diferente desta. */
  private readonly anterior = computed(() =>
    this.visitadas()
      .filter((u) => caminho(u) !== this.atual())
      .at(-1),
  );
  /** Sem página anterior (abriu por um link), sobe para a do menu e, dela, para o início. */
  readonly destino = computed(() => {
    const aqui = this.atual();
    if (this.anterior() || aqui === INICIO) return this.anterior() ?? null;
    const doMenu = `/${aqui.split('/')[1]}`;
    return doMenu === aqui ? INICIO : doMenu;
  });

  constructor() {
    this.router.events
      .pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe((e) => {
        this.atual.set(caminho(e.urlAfterRedirects));
        // O passeio do tutorial abre telas sozinho: não foi a pessoa que passou por elas.
        if (this.tutorial.aberto()) return;
        const trocou = this.router.lastSuccessfulNavigation()?.extras.replaceUrl;
        this.visitadas.update((l) => registrar(l, e.urlAfterRedirects, trocou));
      });
  }

  voltar(): void {
    const destino = this.destino();
    // Ao subir, a página nova toma o lugar desta: senão o próximo toque voltaria para cá.
    if (destino) void this.router.navigateByUrl(destino, { replaceUrl: !this.anterior() });
  }
}

/** O caminho depois de abrir `url`. `trocou`: a página nova tomou o lugar da atual, como ao salvar. */
export function registrar(lista: string[], url: string, trocou = false): string[] {
  const novo = caminho(url);
  // Mesma página com outro filtro: guarda o filtro mais recente.
  const base = trocou || caminho(lista.at(-1) ?? '') === novo ? lista.slice(0, -1) : lista;
  // Voltou à anterior (por aqui, pelo navegador ou por um "Voltar aos alunos"): a que ficou sai.
  const anteriores = [base.length - 1, base.length - 2];
  const i = anteriores.find((n) => n >= 0 && caminho(base[n]) === novo);
  return [...(i === undefined ? base : base.slice(0, i)), url].slice(-LIMITE);
}

/**
 * Leva à página anterior, com o endereço que ela tinha. Some só no início, quando não há para onde
 * voltar, e fora da moldura da aplicação.
 */
@Component({
  selector: 'cca-voltar',
  imports: [Icone, MatButtonModule, MatTooltipModule, TranslocoDirective],
  template: `
    @if (paginas?.destino()) {
      <button
        *transloco="let t"
        mat-icon-button
        type="button"
        (click)="paginas?.voltar()"
        [matTooltip]="t('menu.voltar')"
        [attr.aria-label]="t('menu.voltar_ajuda')"
      >
        <cca-icone [desenho]="seta" />
      </button>
    }
  `,
  styles: `
    :host {
      display: block;
      flex: none;
    }
    :host(:empty) {
      display: none;
    }
    button {
      display: grid;
      place-items: center;
      width: 44px;
      height: 44px;
      padding: 0;
      border: 1px solid var(--linha);
      background: var(--superficie);
      color: var(--primaria);
    }
    @media print {
      :host {
        display: none;
      }
    }
  `,
})
export class Voltar {
  protected readonly paginas = inject(PaginasVisitadas, { optional: true });
  protected readonly seta = mdiArrowLeft;
}
