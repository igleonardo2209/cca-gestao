package br.com.cca.gestao.compartilhado.seguranca;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.Base64;
import java.util.HexFormat;
import javax.crypto.Cipher;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/** Cifra e resumos. A chave vem do ambiente (CCA_CHAVE) e nunca fica no banco nem no código. */
@Component
public class Cifra {
  private static final byte VERSAO = 1;
  private static final int NONCE = 12;
  private static final SecureRandom SORTEIO = new SecureRandom();

  /** Sem letras e números que se confundem, porque o texto é ditado ou copiado à mão. */
  private static final String LETRAS = "abcdefghjkmnpqrstuvwxyz23456789";

  private final SecretKeySpec paraCifrar;
  private final byte[] paraResumir;

  Cifra(@Value("${cca.chave}") String chave) {
    byte[] mestra;
    try {
      mestra = Base64.getDecoder().decode(chave.trim());
    } catch (IllegalArgumentException e) {
      throw new IllegalStateException("CCA_CHAVE precisa estar em base64");
    }
    if (mestra.length != 32) throw new IllegalStateException("CCA_CHAVE precisa ter 32 bytes");
    // Uma chave para cada uso, derivadas da mesma.
    paraCifrar = new SecretKeySpec(hmac(mestra, "cifra"), "AES");
    paraResumir = hmac(mestra, "resumo");
  }

  /**
   * AES-256-GCM. O {@code dono} entra na conferência: o texto cifrado de um não serve para outro.
   */
  public byte[] cifrar(byte[] claro, String dono) {
    byte[] nonce = new byte[NONCE];
    SORTEIO.nextBytes(nonce);
    byte[] cifrado = gcm(Cipher.ENCRYPT_MODE, nonce, claro, dono);
    return ByteBuffer.allocate(1 + NONCE + cifrado.length)
        .put(VERSAO)
        .put(nonce)
        .put(cifrado)
        .array();
  }

  public byte[] decifrar(byte[] guardado, String dono) {
    if (guardado.length <= 1 + NONCE) throw new IllegalStateException("texto cifrado incompleto");
    if (guardado[0] != VERSAO) throw new IllegalStateException("versão de cifra desconhecida");
    byte[] nonce = Arrays.copyOfRange(guardado, 1, 1 + NONCE);
    return gcm(
        Cipher.DECRYPT_MODE, nonce, Arrays.copyOfRange(guardado, 1 + NONCE, guardado.length), dono);
  }

  /** Resumo com chave, para códigos curtos: quem copiar o banco não consegue testar todos. */
  public String resumoComChave(String texto) {
    return HexFormat.of().formatHex(hmac(paraResumir, texto));
  }

  /** Resumo simples, só para valores longos e sorteados. */
  public static String resumo(String texto) {
    try {
      return HexFormat.of()
          .formatHex(
              MessageDigest.getInstance("SHA-256").digest(texto.getBytes(StandardCharsets.UTF_8)));
    } catch (GeneralSecurityException e) {
      throw new IllegalStateException(e);
    }
  }

  /** 256 bits. */
  public static String sortearToken() {
    return Base64.getUrlEncoder().withoutPadding().encodeToString(sortear(32));
  }

  public static byte[] sortear(int bytes) {
    byte[] b = new byte[bytes];
    SORTEIO.nextBytes(b);
    return b;
  }

  public static String sortearLetras(int quantas) {
    StringBuilder s = new StringBuilder(quantas);
    for (int i = 0; i < quantas; i++) s.append(LETRAS.charAt(SORTEIO.nextInt(LETRAS.length())));
    return s.toString();
  }

  private byte[] gcm(int modo, byte[] nonce, byte[] dados, String dono) {
    try {
      Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
      c.init(modo, paraCifrar, new GCMParameterSpec(128, nonce));
      c.updateAAD(dono.getBytes(StandardCharsets.UTF_8));
      return c.doFinal(dados);
    } catch (GeneralSecurityException e) {
      throw new IllegalStateException("não foi possível cifrar ou decifrar", e);
    }
  }

  private static byte[] hmac(byte[] chave, String texto) {
    try {
      Mac m = Mac.getInstance("HmacSHA256");
      m.init(new SecretKeySpec(chave, "HmacSHA256"));
      return m.doFinal(texto.getBytes(StandardCharsets.UTF_8));
    } catch (GeneralSecurityException e) {
      throw new IllegalStateException(e);
    }
  }
}
