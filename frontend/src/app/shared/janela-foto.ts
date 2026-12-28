import { afterRenderEffect, Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { TranslocoDirective } from '@jsverse/transloco';
import { LADO_FOTO } from './fotos.service';

const limitar = (v: number, minimo: number, maximo: number) =>
  Math.min(maximo, Math.max(minimo, v));

/** Enquadra a foto em um quadrado: arrastando, ou pelos controles, que funcionam no teclado. */
@Component({
  imports: [MatButtonModule, MatDialogModule, TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
      <h2 mat-dialog-title>{{ t('fotos.ajustar') }}</h2>
      <mat-dialog-content class="pilha">
        <div class="moldura">
          <canvas
            #tela
            [width]="lado"
            [height]="lado"
            (pointerdown)="pegar($event)"
            (pointermove)="arrastar($event)"
          ></canvas>
        </div>
        <p class="suave">{{ t('fotos.ajuda') }}</p>
        <label
          >{{ t('fotos.zoom') }}
          <input
            type="range"
            min="1"
            max="4"
            step="0.05"
            [value]="zoom()"
            #z
            (input)="zoom.set(+z.value)"
        /></label>
        <label
          >{{ t('fotos.horizontal') }}
          <input type="range" min="0" max="100" [value]="x()" #h (input)="x.set(+h.value)"
        /></label>
        <label
          >{{ t('fotos.vertical') }}
          <input type="range" min="0" max="100" [value]="y()" #v (input)="y.set(+v.value)"
        /></label>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-stroked-button type="button" mat-dialog-close>{{ t('acoes.cancelar') }}</button>
        <button mat-flat-button type="button" (click)="usar()">{{ t('fotos.usar') }}</button>
      </mat-dialog-actions>
    </ng-container>
  `,
  styles: `
    .moldura {
      justify-self: center;
      width: min(240px, 60vw);
      aspect-ratio: 1;
      margin: 0 auto;
      overflow: hidden;
      border-radius: 50%;
      outline: 3px solid var(--linha);
    }
    canvas {
      display: block;
      width: 100%;
      height: 100%;
      cursor: move;
      /* O dedo move a foto, e não a página. */
      touch-action: none;
    }
    label {
      display: grid;
      gap: 4px;
      font-weight: 600;
    }
    input {
      width: 100%;
      min-height: 32px;
      font-size: 1rem;
      margin: 0;
      accent-color: var(--primaria);
    }
  `,
})
export class JanelaFoto {
  private readonly foto = inject<HTMLCanvasElement>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<JanelaFoto, string>>(MatDialogRef);
  private readonly tela = viewChild<ElementRef<HTMLCanvasElement>>('tela');
  protected readonly lado = LADO_FOTO;
  protected readonly zoom = signal(1);
  /** Posição do recorte, de 0 a 100% da sobra. Em foto em pé, o rosto costuma estar no alto. */
  protected readonly x = signal(50);
  protected readonly y = signal(25);
  private ponto = { x: 0, y: 0 };

  constructor() {
    afterRenderEffect(() => {
      const c = this.tela()?.nativeElement.getContext('2d');
      if (!c) return;
      const r = this.recorte();
      // Imagem com transparência ganha fundo branco, porque a foto é guardada em JPEG.
      c.fillStyle = '#fff';
      c.fillRect(0, 0, LADO_FOTO, LADO_FOTO);
      c.drawImage(this.foto, r.x, r.y, r.lado, r.lado, 0, 0, LADO_FOTO, LADO_FOTO);
    });
  }

  private recorte() {
    const { width, height } = this.foto;
    const lado = Math.min(width, height) / this.zoom();
    return {
      lado,
      x: ((width - lado) * this.x()) / 100,
      y: ((height - lado) * this.y()) / 100,
    };
  }
  protected pegar(e: PointerEvent): void {
    (e.target as Element).setPointerCapture(e.pointerId);
    this.ponto = { x: e.clientX, y: e.clientY };
  }
  protected arrastar(e: PointerEvent): void {
    if (!e.buttons) return;
    const { lado } = this.recorte();
    const escala = lado / (e.target as Element).clientWidth;
    const mover = (de: number, passo: number, sobra: number) =>
      sobra > 0 ? limitar(de - (passo * escala * 100) / sobra, 0, 100) : de;
    this.x.update((v) => mover(v, e.clientX - this.ponto.x, this.foto.width - lado));
    this.y.update((v) => mover(v, e.clientY - this.ponto.y, this.foto.height - lado));
    this.ponto = { x: e.clientX, y: e.clientY };
  }
  protected usar(): void {
    this.ref.close(this.tela()!.nativeElement.toDataURL('image/jpeg', 0.82));
  }
}
