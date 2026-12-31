package br.com.cca.gestao.compartilhado.valor;

import java.util.Locale;

/** Dinheiro anda em centavos inteiros e só vira texto na hora de mostrar. */
public final class Reais {
  private static final Locale BRASIL = Locale.of("pt", "BR");

  private Reais() {}

  /** 199900 vira 1.999,00. */
  public static String texto(long centavos) {
    return String.format(BRASIL, "%,d,%02d", centavos / 100, centavos % 100);
  }

  public static String comCifrao(long centavos) {
    return "R$ " + texto(centavos);
  }
}
