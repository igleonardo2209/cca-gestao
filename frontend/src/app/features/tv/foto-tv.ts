import { Component, computed, inject, input, resource } from '@angular/core';
import { FotosService } from '../../shared/fotos.service';
import { AniversarianteTv } from './modelos';

/** Foto grande ou, sem ela, as iniciais. O nome está sempre escrito ao lado. */
@Component({
  selector: 'cca-foto-tv',
  host: { 'aria-hidden': 'true', '[style.--lado]': 'lado()' },
  template: `
    @if (pessoa().foto && imagem.hasValue()) {
      <img [src]="imagem.value()" alt="" />
    } @else {
      {{ iniciais() }}
    }
  `,
  styles: `
    :host {
      --l: calc(var(--u) * var(--lado));
      display: grid;
      place-items: center;
      flex: none;
      width: var(--l);
      height: var(--l);
      overflow: hidden;
      border: calc(var(--l) * 0.045) solid var(--ouro);
      border-radius: 50%;
      background: var(--marinho);
      color: #fff;
      font: italic 900 calc(var(--l) * 0.36) / 1 var(--cabeca);
    }
    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  `,
})
export class FotoTv {
  private readonly fotos = inject(FotosService);
  readonly pessoa = input.required<AniversarianteTv>();
  /** Em unidades da tela. */
  readonly lado = input(4);
  protected readonly iniciais = computed(() =>
    this.pessoa()
      .nome.split(' ')
      .filter((_, i, l) => i === 0 || i === l.length - 1)
      .map((p) => p[0].toUpperCase())
      .join(''),
  );
  protected readonly imagem = resource({
    params: () => {
      const { dono, id, foto } = this.pessoa();
      return foto ? { dono, id, foto } : undefined;
    },
    loader: ({ params: p }) => this.fotos.endereco(p.dono, p.id, p.foto, '/api/tv/fotos'),
  });
}
