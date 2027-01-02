package br.com.cca.gestao.solicitacoes.aplicacao;

import java.util.Arrays;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** O que se digita para escolher páginas: "1, 3, 5-8" ou "5 a 8". */
final class ListaDePaginas {
  private static final Pattern PARTE = Pattern.compile("(\\d{1,4})(?:-(\\d{1,4}))?");
  private static final Pattern ATE = Pattern.compile("\\s*(?:-|–|\\ba\\b|\\bto\\b)\\s*");

  private ListaDePaginas() {}

  /** Se há ao menos uma página e todas vão até a última. */
  static boolean vale(String texto, int ultima) {
    var partes =
        Arrays.stream(ATE.matcher(texto.toLowerCase()).replaceAll("-").split("[\\s,;]+"))
            .filter(p -> !p.isEmpty())
            .toList();
    return !partes.isEmpty()
        && partes.stream()
            .allMatch(p -> {
              Matcher m = PARTE.matcher(p);
              if (!m.matches()) return false;
              int de = Integer.parseInt(m.group(1));
              int ate = m.group(2) == null ? de : Integer.parseInt(m.group(2));
              return de >= 1 && de <= ate && ate <= ultima;
            });
  }
}
