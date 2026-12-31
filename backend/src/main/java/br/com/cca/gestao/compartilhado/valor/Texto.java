package br.com.cca.gestao.compartilhado.valor;

import java.text.Normalizer;
import java.util.Locale;
import java.util.stream.Collectors;
import java.util.stream.Stream;

public final class Texto {
  private Texto() {}

  /** Junta o que estiver preenchido. */
  public static String juntar(String separador, String... partes) {
    return Stream.of(partes)
        .filter(p -> p != null && !p.isEmpty())
        .collect(Collectors.joining(separador));
  }

  /** "Lara Souza" ou "Ana de Souza": o que aparece onde qualquer visitante vê. */
  public static String doisNomes(String nome) {
    String[] partes = nome.strip().split("\\s+");
    // A partícula sozinha não é nome.
    int n = partes.length > 1 && partes[1].matches("(?i)d[aeo]s?|e") ? 3 : 2;
    return Stream.of(partes).limit(n).collect(Collectors.joining(" "));
  }

  /** Para comparar: sem acento, em minúsculas e com um espaço só entre as palavras. */
  public static String semAcento(String v) {
    return Contatos.nome(Normalizer.normalize(v, Normalizer.Form.NFD).replaceAll("\\p{M}+", ""))
        .toLowerCase(Locale.ROOT);
  }
}
