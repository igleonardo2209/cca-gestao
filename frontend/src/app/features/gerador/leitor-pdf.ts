import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist';

export type Pdf = PDFDocumentProxy;

/** A biblioteca é grande: só chega quando alguém abre um livro. A versão `legacy` atende Safari antigo. */
export async function abrirPdf(arquivo: Blob): Promise<Pdf> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const pasta = new URL('pdfjs/', document.baseURI).href;
  pdfjs.GlobalWorkerOptions.workerSrc = `${pasta}pdf.worker.min.mjs`;
  return pdfjs.getDocument({
    data: new Uint8Array(await arquivo.arrayBuffer()),
    cMapUrl: `${pasta}cmaps/`,
    standardFontDataUrl: `${pasta}standard_fonts/`,
    wasmUrl: `${pasta}wasm/`,
  }).promise;
}

async function desenhar(pagina: PDFPageProxy, largura: number, papel: boolean) {
  const viewport = pagina.getViewport({ scale: largura / pagina.getViewport({ scale: 1 }).width });
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  await pagina.render({ canvas, viewport, intent: papel ? 'print' : 'display' }).promise;
  pagina.cleanup();
  return canvas;
}

/** Imagem de uma página, com a largura pedida em pixels. Quem recebe o endereço o libera depois. */
export async function imagemDaPagina(
  pdf: Pdf,
  numero: number,
  largura: number,
  papel = false,
): Promise<string> {
  const canvas = await desenhar(await pdf.getPage(numero), largura, papel);
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/jpeg', 0.9));
  // O Safari só devolve a memória do desenho quando ele encolhe.
  canvas.width = canvas.height = 0;
  if (!blob) throw new Error('página sem imagem');
  return URL.createObjectURL(blob);
}
