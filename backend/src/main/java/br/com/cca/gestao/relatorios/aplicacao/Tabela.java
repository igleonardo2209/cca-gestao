package br.com.cca.gestao.relatorios.aplicacao;

import com.fasterxml.jackson.annotation.JsonValue;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.stream.Stream;

/** As linhas de um relatório, com o nome e o tipo de cada coluna. */
public record Tabela(List<Coluna> colunas, List<Linha> linhas, List<Total> resumo) {
  /** CHAVES traz uma ou mais chaves de tradução, separadas por {@code |}. */
  public enum Tipo {
    TEXTO,
    NUMERO,
    PERCENTUAL,
    DATA,
    CHAVES;

    @JsonValue
    String nome() {
      return name().toLowerCase(Locale.ROOT);
    }
  }

  public record Coluna(String id, Tipo tipo) {}

  public record Total(String id, Tipo tipo, Object valor) {}

  /** Os valores de cada coluna; os vazios vão como {@code null}. */
  public static final class Linha extends LinkedHashMap<String, Object> {
    private static final long serialVersionUID = 1L;

    Linha com(String coluna, Object valor) {
      put(coluna, valor);
      return this;
    }

    Linha com(Linha outra) {
      putAll(outra);
      return this;
    }

    String texto(String coluna) {
      return (String) get(coluna);
    }

    long numero(String coluna) {
      return get(coluna) instanceof Number n ? n.longValue() : 0;
    }
  }

  static List<Coluna> textos(String... ids) {
    return colunas(Tipo.TEXTO, ids);
  }

  static List<Coluna> numeros(String... ids) {
    return colunas(Tipo.NUMERO, ids);
  }

  static List<Coluna> datas(String... ids) {
    return colunas(Tipo.DATA, ids);
  }

  static List<Coluna> percentual(String id) {
    return colunas(Tipo.PERCENTUAL, id);
  }

  static List<Coluna> chaves(String id) {
    return colunas(Tipo.CHAVES, id);
  }

  private static List<Coluna> colunas(Tipo tipo, String... ids) {
    return Stream.of(ids).map(id -> new Coluna(id, tipo)).toList();
  }

  @SafeVarargs
  static List<Coluna> juntar(List<Coluna>... partes) {
    return Stream.of(partes).flatMap(List::stream).toList();
  }

  static Total total(String id, Object valor) {
    return new Total(id, Tipo.NUMERO, valor);
  }

  static Total percentual(String id, Object valor) {
    return new Total(id, Tipo.PERCENTUAL, valor);
  }

  static long soma(List<Linha> linhas, String coluna) {
    return linhas.stream().mapToLong(l -> l.numero(coluna)).sum();
  }

  static long contar(List<Linha> linhas, String coluna, String valor) {
    return linhas.stream().filter(l -> valor.equals(l.get(coluna))).count();
  }

  static long distintos(List<Linha> linhas, String coluna) {
    return linhas.stream().map(l -> l.get(coluna)).filter(Objects::nonNull).distinct().count();
  }
}
