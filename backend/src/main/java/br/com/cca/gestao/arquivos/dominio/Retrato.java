package br.com.cca.gestao.arquivos.dominio;

import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Optional;
import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.stream.MemoryCacheImageInputStream;
import javax.imageio.stream.MemoryCacheImageOutputStream;

/** Foto de perfil. É desenhada de novo: só passam os pontos da imagem, sem local nem aparelho. */
public final class Retrato {
  private static final int LADO_MAXIMO = 1024;
  private static final float QUALIDADE = 0.88f;

  private Retrato() {}

  /** Vazio quando não é um JPEG que dê para abrir. */
  public static Optional<byte[]> regravar(byte[] jpeg) {
    ImageReader leitor = ImageIO.getImageReadersByFormatName("jpeg").next();
    try (var entrada = new MemoryCacheImageInputStream(new ByteArrayInputStream(jpeg))) {
      leitor.setInput(entrada, true, true);
      // O tamanho vem no começo: a imagem enorme é recusada antes de ocupar a memória.
      int largura = leitor.getWidth(0);
      int altura = leitor.getHeight(0);
      if (largura > LADO_MAXIMO || altura > LADO_MAXIMO) return Optional.empty();
      BufferedImage limpa = new BufferedImage(largura, altura, BufferedImage.TYPE_INT_RGB);
      Graphics2D g = limpa.createGraphics();
      g.drawImage(leitor.read(0), 0, 0, Color.WHITE, null);
      g.dispose();
      return Optional.of(gravar(limpa));
    } catch (IOException | RuntimeException e) {
      // Arquivo malformado também derruba o leitor com erros de índice e de argumento.
      return Optional.empty();
    } finally {
      leitor.dispose();
    }
  }

  private static byte[] gravar(BufferedImage imagem) throws IOException {
    ImageWriter escritor = ImageIO.getImageWritersByFormatName("jpeg").next();
    ByteArrayOutputStream bytes = new ByteArrayOutputStream();
    try (var saida = new MemoryCacheImageOutputStream(bytes)) {
      ImageWriteParam p = escritor.getDefaultWriteParam();
      p.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
      p.setCompressionQuality(QUALIDADE);
      escritor.setOutput(saida);
      escritor.write(null, new IIOImage(imagem, null, null), p);
    } finally {
      escritor.dispose();
    }
    return bytes.toByteArray();
  }
}
