package br.com.cca.gestao.acesso.dominio;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.util.OptionalLong;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

/**
 * Código de 6 dígitos que muda a cada 30 segundos (RFC 6238), igual ao dos aplicativos de celular.
 */
public final class Totp {
  private static final String BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  private static final long PASSO = 30_000;

  private Totp() {}

  public static long passoAtual() {
    return System.currentTimeMillis() / PASSO;
  }

  public static String codigo(byte[] segredo, long passo) {
    try {
      Mac mac = Mac.getInstance("HmacSHA1");
      mac.init(new SecretKeySpec(segredo, "HmacSHA1"));
      byte[] h = mac.doFinal(ByteBuffer.allocate(8).putLong(passo).array());
      int n = ByteBuffer.wrap(h).getInt(h[h.length - 1] & 15) & Integer.MAX_VALUE;
      return "%06d".formatted(n % 1_000_000);
    } catch (GeneralSecurityException e) {
      throw new IllegalStateException(e);
    }
  }

  /** O passo do código, com folga de 30 s para relógio adiantado ou atrasado. */
  public static OptionalLong conferir(byte[] segredo, String codigo, long ultimo) {
    long agora = passoAtual();
    byte[] dado = codigo.getBytes(StandardCharsets.UTF_8);
    for (long p : new long[] {agora, agora - 1, agora + 1})
      if (p > ultimo
          && MessageDigest.isEqual(codigo(segredo, p).getBytes(StandardCharsets.UTF_8), dado))
        return OptionalLong.of(p);
    return OptionalLong.empty();
  }

  /** Como o aplicativo de códigos lê o segredo. */
  public static String base32(byte[] dados) {
    StringBuilder s = new StringBuilder();
    int resto = 0;
    int bits = 0;
    for (byte b : dados) {
      resto = (resto << 8) | (b & 0xff);
      for (bits += 8; bits >= 5; bits -= 5) s.append(BASE32.charAt((resto >> (bits - 5)) & 31));
      resto &= (1 << bits) - 1;
    }
    return bits > 0 ? s.append(BASE32.charAt((resto << (5 - bits)) & 31)).toString() : s.toString();
  }
}
