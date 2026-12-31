package br.com.cca.gestao.compartilhado.valor;

import java.math.BigDecimal;

/** Notas e pontos: até duas casas. */
public final class Decimais {
  private Decimais() {}

  /** 25 e 25,00 são o mesmo valor, e saem iguais na tela. */
  public static BigDecimal limpo(BigDecimal v) {
    if (v == null) return null;
    BigDecimal s = v.stripTrailingZeros();
    return s.scale() < 0 ? s.setScale(0) : s;
  }

  /** De zero ao máximo, com até duas casas. */
  public static boolean nota(BigDecimal v, BigDecimal maximo) {
    return v != null && v.signum() >= 0 && v.compareTo(maximo) <= 0 && limpo(v).scale() <= 2;
  }

  public static boolean iguais(BigDecimal a, BigDecimal b) {
    return a == null || b == null ? a == b : a.compareTo(b) == 0;
  }
}
