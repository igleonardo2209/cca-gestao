import { abrirImagem } from '../../shared/imagem';

/** A logo, em PNG para manter o fundo transparente. */
export const reduzirImagem = async (arquivo: File): Promise<string> =>
  (await abrirImagem(arquivo, 900, 450)).toDataURL('image/png');
