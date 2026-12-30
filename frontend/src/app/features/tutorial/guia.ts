import { A11yModule } from '@angular/cdk/a11y';
import {
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Router } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { mdiClose } from '@mdi/js';
import { PreferenciasService } from '../../core/preferencias.service';
import { SessaoService } from '../../core/sessao.service';
import { Icone } from '../../shared/icone';
import { assuntosPara } from './passos';
import { Caixa, juntar, posicionar, recorte } from './posicao';
import { TutorialService } from './tutorial';

/** Tempo para a tela carregar antes de destacar o título dela no lugar do item. */
const ESPERA = 1500;
const RITMO = 120;

/** Passeio pelas telas reais: escurece tudo, destaca um item por vez e explica ao lado. */
@Component({
  selector: 'cca-guia',
  imports: [A11yModule, Icone, MatButtonModule, TranslocoDirective],
  host: {
    '(document:keydown.escape)': 'sair()',
    '(document:keydown.arrowright)': 'n() >= 0 && !ultima() && ir(n() + 1)',
    '(document:keydown.arrowleft)': 'n() > 0 && ir(n() - 1)',
    '(window:resize)': 'medir()',
  },
  template: `
    <ng-container *transloco="let t">
      <svg class="sombra" aria-hidden="true" width="100%" height="100%">
        <path fill-rule="evenodd" [attr.d]="sombra()" />
      </svg>
      @if (lugar().alvo; as a) {
        <!-- Refeito a cada parada, para piscar de novo. -->
        @for (parada of [n()]; track parada) {
          <div
            class="foco"
            aria-hidden="true"
            [style.left.px]="a.x"
            [style.top.px]="a.y"
            [style.width.px]="a.l"
            [style.height.px]="a.a"
            (click)="seguir()"
          ></div>
        }
      }
      <div
        #balao
        class="balao"
        role="dialog"
        aria-modal="true"
        aria-label="Tutorial"
        cdkTrapFocus
        [class.inicio]="n() < 0"
        [class.espera]="!pronto()"
        [style.left.px]="lugar().x"
        [style.top.px]="lugar().y"
      >
        @if (parada(); as p) {
          <div class="topo">
            <span class="suave" role="status">{{
              t('tutorial.passo', { n: n() + 1, total: paradas.length })
            }}</span>
            <button
              mat-icon-button
              type="button"
              [attr.aria-label]="t('tutorial.pular')"
              (click)="sair()"
            >
              <cca-icone [desenho]="icones.fechar" />
            </button>
          </div>
          <div class="trilha" aria-hidden="true">
            <span [style.width.%]="((n() + 1) / paradas.length) * 100"></span>
          </div>
          <h2 #titulo tabindex="-1">{{ t('tutorial.' + p.assunto) }}</h2>
          <p>{{ t(p.texto) }}</p>
          <div class="acoes">
            <button mat-button type="button" class="assuntos" (click)="ir(-1)">
              {{ t('tutorial.assuntos') }}
            </button>
            @if (n()) {
              <button mat-stroked-button type="button" (click)="ir(n() - 1)">
                {{ t('tutorial.voltar') }}
              </button>
            }
            <button mat-flat-button type="button" (click)="seguir()">
              {{ t(ultima() ? 'tutorial.concluir' : 'tutorial.proximo') }}
            </button>
          </div>
        } @else {
          <h2 #titulo tabindex="-1">{{ t('tutorial.bemvindo', { nome }) }}</h2>
          <p>{{ t('tutorial.explica') }}</p>
          <div class="acoes comeco">
            <button mat-flat-button type="button" (click)="ir(0)">
              {{ t('tutorial.completo') }}
            </button>
            @if (daqui !== null) {
              <button mat-stroked-button type="button" (click)="ir(daqui)">
                {{ t('tutorial.esta_tela') }}
              </button>
            }
            <button mat-button type="button" (click)="sair()">{{ t('tutorial.pular') }}</button>
          </div>
          <h3>{{ t('tutorial.escolha') }}</h3>
          <ul>
            @for (a of assuntos; track a.id) {
              @if (a.id !== 'fim') {
                <li>
                  <button type="button" (click)="ir(comeco(a.id))">
                    <cca-icone [desenho]="a.icone" />{{ t('tutorial.' + a.id) }}
                  </button>
                </li>
              }
            }
          </ul>
        }
      </div>
    </ng-container>
  `,
  styles: `
    :host {
      position: fixed;
      inset: 0;
      z-index: 900;
    }
    .sombra {
      position: absolute;
      inset: 0;
    }
    .sombra path {
      fill: #030b24b8;
    }
    .foco {
      position: absolute;
      border-radius: 10px;
      outline: 3px solid #fff;
      box-shadow: 0 0 0 6px #cb0a20;
      cursor: pointer;
      animation: chamar 1.2s ease-in-out 2;
    }
    @keyframes chamar {
      50% {
        box-shadow: 0 0 0 11px #cb0a2066;
      }
    }
    .balao {
      position: absolute;
      box-sizing: border-box;
      width: min(380px, calc(100vw - 24px));
      max-height: calc(100dvh - 24px);
      overflow-y: auto;
      padding: 10px 18px 16px;
      border-radius: 14px;
      background: var(--superficie);
      color: var(--texto);
      box-shadow: 0 12px 40px #0006;
    }
    .balao.inicio {
      width: min(600px, calc(100vw - 24px));
      padding: 22px;
    }
    .espera {
      visibility: hidden;
    }
    .topo {
      display: flex;
      justify-content: space-between;
      align-items: center;
      min-height: 44px;
      margin-right: -8px;
    }
    .trilha {
      height: 5px;
      margin: 2px 0 14px;
      border-radius: 3px;
      background: var(--realce);
      overflow: hidden;
    }
    .trilha span {
      display: block;
      height: 100%;
      background: var(--primaria);
    }
    h2 {
      margin: 0 0 6px;
      outline: none;
    }
    h3 {
      margin: 22px 0 10px;
      font-size: 1rem;
    }
    p {
      margin: 0 0 16px;
      font-size: 1rem;
      line-height: 1.5;
    }
    .acoes {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 8px;
    }
    .comeco {
      justify-content: flex-start;
    }
    .assuntos {
      margin-right: auto;
      margin-left: -12px;
    }
    ul {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 230px), 1fr));
      gap: 8px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li button {
      display: flex;
      gap: 10px;
      align-items: center;
      width: 100%;
      min-height: 46px;
      padding: 0 12px;
      border: 1px solid var(--linha);
      border-radius: 10px;
      background: none;
      color: inherit;
      font: inherit;
      font-weight: 600;
      text-align: left;
      cursor: pointer;
    }
    li button:hover {
      background: var(--realce);
    }
    li cca-icone {
      flex: none;
      color: var(--primaria);
    }
    @media (prefers-reduced-motion: reduce) {
      .foco {
        animation: none;
      }
    }
    @media print {
      :host {
        display: none;
      }
    }
  `,
})
export class Guia {
  private readonly tutorial = inject(TutorialService);
  private readonly router = inject(Router);
  private readonly sessao = inject(SessaoService).atual()!;
  private readonly balao = viewChild<ElementRef<HTMLElement>>('balao');
  private readonly titulo = viewChild<ElementRef<HTMLElement>>('titulo');
  protected readonly icones = { fechar: mdiClose };
  protected readonly nome = this.sessao.nome.split(' ')[0];
  protected readonly assuntos = assuntosPara(this.sessao.permissoes, this.sessao.cargo);
  protected readonly paradas = this.assuntos.flatMap((a) => a.paradas);
  /** Onde a pessoa estava: o passeio completo termina ali. */
  private readonly origem = this.router.url;
  /** Primeira parada da tela em que a pessoa pediu ajuda. */
  protected readonly daqui = this.paradaDaqui();

  /** Parada atual; -1 é a abertura, com a lista de assuntos. */
  protected readonly n = signal(-1);
  protected readonly parada = computed(() => this.paradas[this.n()]);
  protected readonly ultima = computed(() => this.n() === this.paradas.length - 1);
  protected readonly pronto = signal(true);

  private readonly tela = signal({ l: innerWidth, a: innerHeight });
  private readonly tamanho = signal({ l: 380, a: 220 });
  private readonly alvo = signal<Caixa | null>(null);
  private readonly noMenu = signal<Caixa | null>(null);
  protected readonly lugar = computed(() => posicionar(this.alvo(), this.tamanho(), this.tela()));
  protected readonly sombra = computed(() =>
    recorte(
      this.tela(),
      [this.lugar().alvo, this.noMenu()].filter((c) => !!c),
    ),
  );
  private desde = 0;

  constructor() {
    // A tela por trás carrega e muda de tamanho sozinha: o destaque acompanha.
    const relogio = setInterval(() => this.medir(), RITMO);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(relogio);
      this.tutorial.aberto.set(false);
    });
    this.mostrar();
  }

  protected comeco(assunto: string): number {
    return this.paradas.findIndex((p) => p.assunto === assunto);
  }
  protected seguir(): void {
    if (!this.ultima()) void this.ir(this.n() + 1);
    else {
      void this.router.navigateByUrl(this.origem);
      this.sair();
    }
  }
  /** Sair no meio deixa a pessoa na tela que estava sendo explicada. */
  protected sair(): void {
    void this.tutorial.fechar();
  }
  protected async ir(n: number): Promise<void> {
    this.pronto.set(false);
    this.n.set(n);
    this.desde = Date.now();
    const rota = this.parada()?.rota;
    // `false` é a pessoa preferindo ficar para não perder o que digitou.
    if (rota && rota !== this.caminho() && (await this.router.navigateByUrl(rota)) === false)
      return this.sair();
    if (this.n() === n) this.mostrar();
  }

  private paradaDaqui(): number | null {
    if (!inject(PreferenciasService).atual().tutorialVisto) return null;
    const tela = `/${this.caminho().split('/')[1]}`;
    const n = this.paradas.findIndex((p) => p.rota === tela);
    return n < 0 ? null : n;
  }
  private caminho(): string {
    return this.router.url.split(/[?#]/)[0];
  }
  /** Depois de desenhar o texto novo, para medir o balão no tamanho certo. */
  private mostrar(): void {
    requestAnimationFrame(() => this.medir());
  }

  protected medir(): void {
    const balao = this.balao()?.nativeElement;
    if (!balao) return;
    this.trocar(this.tela, { l: innerWidth, a: innerHeight });
    const b = balao.getBoundingClientRect();
    this.trocar(this.tamanho, { l: b.width, a: b.height });

    const p = this.parada();
    const naTela = !p?.rota || p.rota === this.caminho();
    let itens = p && naTela ? this.achar(p.alvo) : [];
    const demorou = Date.now() - this.desde > ESPERA;
    if (p && !itens.length && demorou) itens = this.achar(['main cca-cabecalho-pagina']);
    this.trazer(itens, b.height);
    this.trocar(this.alvo, juntar(itens.map(caixa), this.tela()));
    const atual = p?.rota ? this.achar(['aside a[aria-current="page"]']) : [];
    this.trocar(this.noMenu, juntar(atual.map(caixa), this.tela(), 0));

    const chegou = !this.pronto() && (!p || itens.length > 0 || demorou);
    if (chegou) this.pronto.set(true);
    // Leitor de tela acompanha cada parada; e a troca de tela leva o foco ao conteúdo: ele volta.
    if (chegou || (this.pronto() && !balao.contains(document.activeElement) && !temJanela()))
      setTimeout(() => this.titulo()?.nativeElement.focus({ preventScroll: true }));
  }
  private achar(seletores: string[]): Element[] {
    for (const s of seletores) {
      const itens = [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length);
      if (itens.length) return itens;
    }
    return [];
  }
  /** Rola a tela por trás só se o item não estiver à vista. */
  private trazer(itens: Element[], balao: number): void {
    const [item] = itens;
    if (!item?.closest('main')) return;
    const { top, bottom, height } = item.getBoundingClientRect();
    const topo = document.querySelector('main')!.getBoundingClientRect().top;
    const cabe = height + balao + topo + 40 < innerHeight;
    if (cabe ? top < topo || bottom > innerHeight - 8 : Math.abs(top - topo) > 24)
      item.scrollIntoView({ block: cabe ? 'center' : 'start' });
  }
  private trocar<T>(s: { (): T; set(v: T): void }, novo: T): void {
    if (JSON.stringify(s()) !== JSON.stringify(novo)) s.set(novo);
  }
}

function caixa(e: Element): Caixa {
  const { left, top, width, height } = e.getBoundingClientRect();
  return { x: left, y: top, l: width, a: height };
}
/** Uma confirmação aberta por cima do passeio fica com o foco. */
function temJanela(): boolean {
  return !!document.querySelector('mat-dialog-container');
}
