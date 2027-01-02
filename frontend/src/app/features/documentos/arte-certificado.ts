import { Component } from '@angular/core';

/**
 * Os cantos, a moldura e a águia ao fundo do certificado, redesenhados sobre o modelo da escola para
 * saírem nítidos no papel: a arte original é uma imagem de 1536 x 1024.
 */
@Component({
  selector: 'cca-arte-certificado',
  host: { 'aria-hidden': 'true' },
  template: `
    <img src="marca/aguia-certificado.webp" alt="" />
    <svg viewBox="0 0 1536 1076" focusable="false">
      <defs>
        <linearGradient id="cert-azul" x1="0" y1="0" x2="1" y2="0.6">
          <stop offset="0" stop-color="#001a54" />
          <stop offset="0.75" stop-color="#0049b8" />
        </linearGradient>
        <linearGradient id="cert-azul-2" x1="1" y1="1" x2="0" y2="0.3">
          <stop offset="0" stop-color="#001a54" />
          <stop offset="0.8" stop-color="#0049b8" />
        </linearGradient>
        <linearGradient id="cert-marinho" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stop-color="#013184" />
          <stop offset="1" stop-color="#001443" />
        </linearGradient>
        <linearGradient id="cert-vermelho" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stop-color="#c4000c" />
          <stop offset="0.6" stop-color="#fb040e" />
        </linearGradient>
        <linearGradient
          id="cert-topo"
          gradientUnits="userSpaceOnUse"
          x1="325"
          y1="0"
          x2="1516"
          y2="0"
        >
          <stop offset="0" stop-color="#0a3fb4" />
          <stop offset="1" stop-color="#e3000f" />
        </linearGradient>
        <linearGradient
          id="cert-lado"
          gradientUnits="userSpaceOnUse"
          x1="0"
          y1="21"
          x2="0"
          y2="1055"
        >
          <stop offset="0" stop-color="#e3000f" />
          <stop offset="0.55" stop-color="#04209a" />
          <stop offset="1" stop-color="#e3000f" />
        </linearGradient>
        <linearGradient
          id="cert-base"
          gradientUnits="userSpaceOnUse"
          x1="21"
          y1="0"
          x2="1210"
          y2="0"
        >
          <stop offset="0" stop-color="#e3000f" />
          <stop offset="1" stop-color="#0a5fd8" />
        </linearGradient>
      </defs>
      <!-- Moldura -->
      <path d="M0 19H1518V23H0Z" fill="url(#cert-topo)" />
      <path d="M1514 19H1518V1057H1514Z" fill="url(#cert-lado)" />
      <path d="M19 19H23V1057H19Z" fill="url(#cert-lado)" />
      <path d="M19 1053H1536V1057H19Z" fill="url(#cert-base)" />
      <!-- Canto de cima -->
      <path d="M0 0H349L0 345Z" fill="#fff" />
      <path d="M0 0H200L0 182Z" fill="url(#cert-azul)" />
      <path d="M200 0H288L0 263V182Z" fill="url(#cert-marinho)" />
      <path d="M197 0H201L0 184V180Z" fill="#1597f0" />
      <path d="M287 0H337L148 172H116L0 277V262Z" fill="url(#cert-vermelho)" />
      <path d="M116 172H175L0 333V277Z" fill="url(#cert-marinho)" />
      <!-- Canto de baixo -->
      <path d="M1536 685V1076H1182L1360 912H1302Z" fill="#fff" />
      <path d="M1386 912L1536 772V859L1309 1076H1206Z" fill="url(#cert-marinho)" />
      <path d="M1536 859V1076H1309Z" fill="url(#cert-azul-2)" />
      <path d="M1536 857V861L1311 1076H1307Z" fill="#1597f0" />
      <path d="M1314 912L1536 697V770L1384 912Z" fill="url(#cert-vermelho)" />
      <path d="M1374 912H1388L1208 1076H1194Z" fill="#f1000c" />
      <path d="M1536 768V773L1389 912H1384Z" fill="#0d55d6" />
    </svg>
  `,
  styles: `
    :host {
      position: absolute;
      inset: 0;
    }
    svg {
      display: block;
      width: 100%;
      height: 100%;
    }
    img {
      position: absolute;
      top: 35%;
      left: 16%;
      width: 68%;
      height: auto;
    }
  `,
})
export class ArteCertificado {}
