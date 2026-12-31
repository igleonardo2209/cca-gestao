package br.com.cca.gestao.configuracao.dominio;

import java.util.Base64;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** A logo chega dentro do próprio texto da configuração. */
public final class Imagem {
  /** Cerca de 500 KB. */
  private static final int MAIOR = 700_000;

  // SVG fica de fora: pode carregar código.
  private static final Pattern DADOS =
      Pattern.compile("data:image/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})");

  private Imagem() {}

  /** O começo do arquivo precisa ser mesmo do tipo que ele diz ser. */
  public static boolean valida(String v) {
    if (v.length() > MAIOR) return false;
    Matcher m = DADOS.matcher(v);
    if (!m.matches()) return false;
    byte[] b;
    try {
      b = Base64.getDecoder().decode(m.group(2));
    } catch (IllegalArgumentException e) {
      return false;
    }
    return switch (m.group(1)) {
      case "png" -> tem(b, 0, 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n');
      case "jpeg" -> tem(b, 0, 0xFF, 0xD8, 0xFF);
      default -> tem(b, 0, 'R', 'I', 'F', 'F') && tem(b, 8, 'W', 'E', 'B', 'P');
    };
  }

  private static boolean tem(byte[] b, int inicio, int... esperado) {
    if (b.length < inicio + esperado.length) return false;
    for (int i = 0; i < esperado.length; i++)
      if ((b[inicio + i] & 0xFF) != esperado[i]) return false;
    return true;
  }
}
