package br.com.cca.gestao.compartilhado.valor;

import java.text.Normalizer;
import java.util.Locale;

public final class Texto {
  private Texto() {}

  /** Para comparar: sem acento, em minúsculas e com um espaço só entre as palavras. */
  public static String semAcento(String v) {
    return Contatos.nome(Normalizer.normalize(v, Normalizer.Form.NFD).replaceAll("\\p{M}+", ""))
        .toLowerCase(Locale.ROOT);
  }
}
