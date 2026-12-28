const TIPOS = ['image/png', 'image/jpeg', 'image/webp'];
export const ACEITA_IMAGEM = TIPOS.join(',');

/**
 * Abre a imagem escolhida e a redesenha dentro do tamanho máximo. O arquivo original,
 * com metadados como o local da foto, não sai do aparelho.
 */
export async function abrirImagem(
  arquivo: File,
  largura: number,
  altura: number,
): Promise<HTMLCanvasElement> {
  if (!TIPOS.includes(arquivo.type)) throw Error('formato');
  const url = URL.createObjectURL(arquivo);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const escala = Math.min(1, largura / img.naturalWidth, altura / img.naturalHeight);
    const tela = document.createElement('canvas');
    tela.width = Math.max(1, Math.round(img.naturalWidth * escala));
    tela.height = Math.max(1, Math.round(img.naturalHeight * escala));
    tela.getContext('2d')!.drawImage(img, 0, 0, tela.width, tela.height);
    return tela;
  } finally {
    URL.revokeObjectURL(url);
  }
}
