import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { TranslocoDirective } from '@jsverse/transloco';
import { paginaSemMargem } from '../../shared/pagina-sem-margem';
import { desenhar, emPe } from './folhas';
import { Pedido } from './folhas/base';

/** As folhas têm o tamanho do A4 em pixels e encolhem até caber na tela. No papel saem inteiras. */
@Component({
  selector: 'cca-folha-impressa',
  imports: [TranslocoDirective],
  encapsulation: ViewEncapsulation.None,
  template: `
    <div
      class="folhas"
      role="region"
      tabindex="0"
      *transloco="let t"
      [attr.aria-label]="t('gerador.previa')"
      [class.espanhol]="pedido().lang === 'es'"
      [style.--z]="escala()"
      [innerHTML]="html()"
    ></div>
  `,
  styleUrl: './folha-impressa.scss',
})
export class FolhaImpressa {
  readonly pedido = input.required<Pedido>();
  private readonly limpador = inject(DomSanitizer);
  private readonly casa = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly largura = signal(0);
  private readonly retrato = computed(() => emPe(this.pedido()));

  // O desenho usa só os nossos modelos, e todo texto digitado passa por `esc` (veja folhas.spec.ts).
  protected readonly html = computed(() =>
    this.limpador.bypassSecurityTrustHtml(desenhar(this.pedido())),
  );
  protected readonly escala = computed(() =>
    this.largura() ? Math.min(1, this.largura() / (this.retrato() ? 793 : 1123)) : 1,
  );

  constructor() {
    paginaSemMargem(() => !this.retrato());
    const fim = inject(DestroyRef);
    afterNextRender(() => {
      const medida = new ResizeObserver(([e]) => this.largura.set(Math.floor(e.contentRect.width)));
      medida.observe(this.casa.nativeElement);
      fim.onDestroy(() => medida.disconnect());
    });
  }
}
