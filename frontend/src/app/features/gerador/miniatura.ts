import {
  afterNextRender,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { miniaturaDaPagina, Pdf } from './leitor-pdf';

/** Uma página do livro. Só é desenhada quando chega perto da tela. */
@Component({
  selector: 'cca-miniatura',
  template: `@if (endereco(); as e) {
    <img [src]="e" alt="" />
  }`,
  styles: `
    :host {
      display: block;
      aspect-ratio: 210 / 280;
      overflow: hidden;
      border-radius: 4px;
      background: #fff;
    }
    img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: contain;
    }
  `,
})
export class Miniatura {
  readonly pdf = input.required<Pdf>();
  readonly numero = input.required<number>();
  /** Lado menor do desenho, em pixels. */
  readonly lado = input(420);
  protected readonly endereco = signal('');

  constructor() {
    const casa = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const fim = inject(DestroyRef);
    let vivo = true;
    fim.onDestroy(() => {
      vivo = false;
      if (this.endereco()) URL.revokeObjectURL(this.endereco());
    });
    afterNextRender(() => {
      const olho = new IntersectionObserver(
        async ([e]) => {
          if (!e.isIntersecting) return;
          olho.disconnect();
          try {
            const url = await miniaturaDaPagina(this.pdf(), this.numero(), this.lado());
            if (vivo) this.endereco.set(url);
            else URL.revokeObjectURL(url);
          } catch {
            // Página com defeito fica em branco; as outras continuam.
          }
        },
        { rootMargin: '300px' },
      );
      olho.observe(casa);
      fim.onDestroy(() => olho.disconnect());
    });
  }
}
