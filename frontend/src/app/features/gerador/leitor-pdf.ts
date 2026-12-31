import type { PDFDocumentProxy } from 'pdfjs-dist';
import { FolhaPronta } from './montar-pdf';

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

/** Desenha uma página em JPEG. `lado` é o lado menor, em pixels. */
async function desenhar(pdf: Pdf, numero: number, lado: number, papel: boolean) {
  const pagina = await pdf.getPage(numero);
  const original = pagina.getViewport({ scale: 1 });
  const viewport = pagina.getViewport({ scale: lado / Math.min(original.width, original.height) });
  const canvas = document.createElement('canvas');
  const [largura, altura] = [Math.round(viewport.width), Math.round(viewport.height)];
  Object.assign(canvas, { width: largura, height: altura });
  await pagina.render({ canvas, viewport, intent: papel ? 'print' : 'display' }).promise;
  pagina.cleanup();
  const imagem = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/jpeg', 0.9));
  // O Safari só devolve a memória do desenho quando ele encolhe.
  canvas.width = canvas.height = 0;
  if (!imagem) throw new Error('página sem imagem');
  return { imagem, largura, altura };
}

/** Endereço da imagem para a tela. Quem recebe o libera depois. */
export const miniaturaDaPagina = async (pdf: Pdf, numero: number, lado: number): Promise<string> =>
  URL.createObjectURL((await desenhar(pdf, numero, lado, false)).imagem);

export async function folhaDaPagina(pdf: Pdf, numero: number, lado: number): Promise<FolhaPronta> {
  const { imagem, ...medidas } = await desenhar(pdf, numero, lado, true);
  return { jpeg: new Uint8Array(await imagem.arrayBuffer()), ...medidas };
}
