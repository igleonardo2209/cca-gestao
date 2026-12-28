const LARGURA = 900;
const ALTURA = 450;

/** Redesenha a imagem em PNG menor. O arquivo original, com seus metadados, não é enviado. */
export async function reduzirImagem(arquivo: File): Promise<string> {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(arquivo.type)) throw Error('formato');
  const url = URL.createObjectURL(arquivo);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const escala = Math.min(1, LARGURA / img.naturalWidth, ALTURA / img.naturalHeight);
    const tela = document.createElement('canvas');
    tela.width = Math.max(1, Math.round(img.naturalWidth * escala));
    tela.height = Math.max(1, Math.round(img.naturalHeight * escala));
    tela.getContext('2d')!.drawImage(img, 0, 0, tela.width, tela.height);
    return tela.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}
