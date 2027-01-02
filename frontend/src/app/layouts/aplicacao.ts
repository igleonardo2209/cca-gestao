import { A11yModule } from '@angular/cdk/a11y';
import { BreakpointObserver } from '@angular/cdk/layout';
import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  inject,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MAT_MENU_DEFAULT_OPTIONS, MatMenuModule, MatMenuTrigger } from '@angular/material/menu';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import {
  mdiAccountCircleOutline,
  mdiChevronDown,
  mdiMenu,
  mdiMenuOpen,
  mdiTranslate,
  mdiWeatherNight,
  mdiWeatherSunny,
} from '@mdi/js';
import { distinctUntilChanged, filter, map, skip } from 'rxjs';
import { ambiente } from '../config/ambiente';
import { AvisosService } from '../core/avisos.service';
import { IDIOMAS, Preferencias } from '../core/modelos';
import { PreferenciasService } from '../core/preferencias.service';
import { SessaoService } from '../core/sessao.service';
import { Avatar } from '../shared/avatar';
import { Icone } from '../shared/icone';
import { PaginasVisitadas, Voltar } from '../shared/voltar';
import { Campainha } from '../features/solicitacoes/campainha';
import { Sino } from '../features/notificacoes/sino';
import { Guia } from '../features/tutorial/guia';
import { TutorialService } from '../features/tutorial/tutorial';
import { BuscaGeral } from './busca-geral';
import { MenuLateral } from './menu-lateral';

@Component({
  imports: [
    A11yModule,
    Avatar,
    BuscaGeral,
    Guia,
    Icone,
    MatButtonModule,
    MatMenuModule,
    MenuLateral,
    RouterLink,
    RouterOutlet,
    Sino,
    TranslocoDirective,
    Voltar,
  ],
  templateUrl: './aplicacao.html',
  styleUrl: './aplicacao.scss',
  providers: [
    PaginasVisitadas,
    {
      // Sem a camada invisível do Material, que segurava a rolagem da tela com um menu aberto.
      provide: MAT_MENU_DEFAULT_OPTIONS,
      useValue: {
        hasBackdrop: false,
        overlapTrigger: false,
        xPosition: 'after',
        yPosition: 'below',
        backdropClass: '',
      },
    },
  ],
  host: { '(document:keydown.escape)': 'gaveta.set(false)' },
})
export class Aplicacao {
  private readonly avisos = inject(AvisosService);
  protected readonly sessao = inject(SessaoService);
  protected readonly tutorial = inject(TutorialService);
  protected readonly preferencias = inject(PreferenciasService).atual;
  protected readonly demonstracao = ambiente.demonstracao;
  protected readonly idiomas = IDIOMAS;
  protected readonly icones = {
    abrir: mdiMenu,
    recolher: mdiMenuOpen,
    idioma: mdiTranslate,
    sol: mdiWeatherSunny,
    lua: mdiWeatherNight,
    conta: mdiAccountCircleOutline,
    abre: mdiChevronDown,
  };

  private readonly telas = toSignal(
    inject(BreakpointObserver)
      .observe(['(min-width: 768px)', '(min-width: 1200px)'])
      .pipe(map((b) => Object.values(b.breakpoints))),
    { initialValue: [true, true] },
  );
  protected readonly celular = computed(() => !this.telas()[0]);
  protected readonly larga = computed(() => this.telas()[1]);
  protected readonly recolhido = computed(() => !this.larga() || this.preferencias().menuRecolhido);
  protected readonly gaveta = signal(false);
  private readonly conteudo = viewChild.required<ElementRef<HTMLElement>>('conteudo');
  private readonly menus = viewChildren(MatMenuTrigger);
  private readonly sino = viewChild(Sino);

  constructor() {
    // Só de existir, já toca quando chega uma solicitação, em qualquer página.
    inject(Campainha);
    // Antes da primeira página terminar de abrir, para ela também entrar no caminho.
    inject(PaginasVisitadas);
    afterNextRender(() => this.tutorial.seForNovo());
    // A cada troca de página, leitor de tela e teclado recomeçam no conteúdo.
    inject(Router)
      .events.pipe(
        filter((e) => e instanceof NavigationEnd),
        map((e) => e.urlAfterRedirects.split('?')[0]),
        distinctUntilChanged(),
        skip(1),
        takeUntilDestroyed(),
      )
      .subscribe(() => {
        this.focarConteudo();
        this.conteudo().nativeElement.scrollTo?.(0, 0);
      });
  }

  /** Rolar a tela fecha os menus do topo. */
  protected fecharMenus(): void {
    for (const m of this.menus()) m.closeMenu();
    this.sino()?.fechar();
  }
  protected focarConteudo(): void {
    this.conteudo().nativeElement.focus({ preventScroll: true });
  }
  protected alternarMenu(): void {
    if (this.larga()) void this.preferir({ menuRecolhido: !this.preferencias().menuRecolhido });
    else this.gaveta.set(true);
  }
  protected async preferir(p: Partial<Preferencias>): Promise<void> {
    await this.sessao.preferir(p).catch((e) => this.avisos.erro(e));
  }
  protected async sair(): Promise<void> {
    await this.sessao.sair().catch((e) => this.avisos.erro(e));
  }
}
