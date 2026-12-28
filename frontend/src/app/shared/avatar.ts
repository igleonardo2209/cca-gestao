import { Component, computed, inject, input, resource } from '@angular/core';
import { DonoFoto, FotosService } from './fotos.service';

/** Foto da pessoa ou, sem ela, as iniciais. Decorativo: o nome está sempre escrito ao lado. */
@Component({
  selector: 'cca-avatar',
  host: {
    'aria-hidden': 'true',
    '[style.--lado.px]': 'lado()',
    '[attr.data-iniciais]': 'iniciais()',
  },
  template: `
    @if (foto() && imagem.hasValue()) {
      <img [src]="imagem.value()" alt="" />
    }
  `,
  styles: `
    :host {
      position: relative;
      display: inline-grid;
      place-items: center;
      flex: none;
      width: var(--lado);
      height: var(--lado);
      overflow: hidden;
      border-radius: 50%;
      font-size: calc(var(--lado) * 0.38);
      font-weight: 700;
      line-height: 1;
      color: #fff;
      background: #0b2687;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    :host::before {
      content: attr(data-iniciais);
    }
    img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  `,
})
export class Avatar {
  private readonly fotos = inject(FotosService);
  readonly nome = input.required<string>();
  readonly dono = input.required<DonoFoto>();
  readonly id = input.required<number>();
  /** Versão da foto; 0 quando não há. */
  readonly foto = input.required<number>();
  readonly lado = input(36);

  protected readonly iniciais = computed(() => {
    const partes = this.nome().trim().split(/\s+/);
    return (partes[0][0] + (partes.length > 1 ? partes.at(-1)![0] : '')).toUpperCase();
  });
  protected readonly imagem = resource({
    params: () =>
      this.foto() ? { dono: this.dono(), id: this.id(), foto: this.foto() } : undefined,
    loader: ({ params }) => this.fotos.endereco(params.dono, params.id, params.foto),
  });
}
