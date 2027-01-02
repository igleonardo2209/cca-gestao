package br.com.cca.gestao.turmas.dominio;

import java.util.regex.Pattern;

public final class Emoji {
  private static final Pattern UM_SO = Pattern.compile("\\X");
  private static final Pattern DESENHO =
      Pattern.compile("\\p{IsExtended_Pictographic}|[\\x{1F1E6}-\\x{1F1FF}]{2}|\\x{20E3}");

  private Emoji() {}

  /** ❤ e ❤️ são o mesmo desenho: o segundo só traz junto um sinal que não aparece. */
  public static boolean mesmo(String a, String b) {
    return a.replace("\uFE0F", "").equals(b.replace("\uFE0F", ""));
  }

  /** Vazio ou exatamente um, contando como um só os compostos, como bandeiras. */
  public static boolean valido(String v) {
    return v.isEmpty() || (UM_SO.matcher(v).matches() && DESENHO.matcher(v).find());
  }
}
