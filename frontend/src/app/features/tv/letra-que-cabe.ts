import {
  afterRenderEffect,
  DestroyRef,
  Directive,
  ElementRef,
  inject,
  input,
  numberAttribute,
} from '@angular/core';

const PASSOS = 24;

/**
 * Escreve em `--letra` o maior valor em que o conteúdo ainda cabe, entre `ccaLetra` e `menor`.
 * A classe desliga as transições do conteúdo, que fariam a medida sair com o tamanho antigo.
 */
@Directive({ selector: '[ccaLetra]', host: { class: 'letra-que-cabe' } })
export class LetraQueCabe {
  readonly maior = input.required({ alias: 'ccaLetra', transform: numberAttribute });
  readonly menor = input.required({ transform: numberAttribute });
  readonly itens = input.required<readonly unknown[]>();
  readonly cabe = input.required<(el: HTMLElement) => boolean>();
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  constructor() {
    const observador = new ResizeObserver(() => this.ajustar());
    observador.observe(this.el);
    inject(DestroyRef).onDestroy(() => observador.disconnect());
    afterRenderEffect(() => {
      this.itens();
      this.ajustar();
    });
    // A letra do painel chega depois do texto e muda a medida.
    void document.fonts.ready.then(() => this.ajustar());
  }

  private ajustar(): void {
    const passo = (this.maior() - this.menor()) / PASSOS;
    for (let i = 0; i <= PASSOS; i++) {
      this.el.style.setProperty('--letra', (this.maior() - i * passo).toFixed(3));
      if (this.cabe()(this.el)) return;
    }
  }
}
