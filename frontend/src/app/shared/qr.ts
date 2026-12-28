import { Component, computed, input } from '@angular/core';
import { encode } from 'uqr';

/** QR code desenhado aqui mesmo: a chave não passa por nenhum serviço de fora. */
@Component({
  selector: 'cca-qr',
  template: `
    <svg [attr.viewBox]="desenho().area" role="img" [attr.aria-label]="descricao()">
      <path [attr.d]="desenho().linhas" fill="#000" />
    </svg>
  `,
  styles: `
    svg {
      display: block;
      width: min(100%, 220px);
      padding: 14px;
      box-sizing: border-box;
      border-radius: 12px;
      /* Branco também no tema escuro: a câmera precisa do contraste. */
      background: #fff;
      shape-rendering: crispEdges;
    }
  `,
})
export class Qr {
  readonly texto = input.required<string>();
  readonly descricao = input.required<string>();
  protected readonly desenho = computed(() => {
    const { data, size } = encode(this.texto(), { ecc: 'M', border: 0 });
    const linhas = data
      .flatMap((l, y) => l.map((preto, x) => (preto ? `M${x} ${y}h1v1h-1z` : '')))
      .join('');
    return { linhas, area: `0 0 ${size} ${size}` };
  });
}
