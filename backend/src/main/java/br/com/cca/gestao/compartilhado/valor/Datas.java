package br.com.cca.gestao.compartilhado.valor;

import br.com.cca.gestao.compartilhado.erro.Falha;
import java.time.LocalDate;
import java.time.Period;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;

/** Datas sem hora, no fuso da escola. Nas telas, data em branco é texto vazio. */
public final class Datas {
  public static final ZoneId ZONA = ZoneId.of("America/Sao_Paulo");
  private static final LocalDate MENOR = LocalDate.of(1900, 1, 1);
  private static final LocalDate MAIOR = LocalDate.of(2200, 1, 1);

  private Datas() {}

  public static LocalDate hoje() {
    return LocalDate.now(ZONA);
  }

  /** {@code null} quando em branco; recusa o que não é data. */
  public static LocalDate ler(String texto) {
    if (texto == null || texto.isEmpty()) return null;
    try {
      LocalDate d = LocalDate.parse(texto);
      Falha.exigir(!d.isBefore(MENOR) && d.isBefore(MAIOR));
      return d;
    } catch (DateTimeParseException e) {
      throw Falha.invalido();
    }
  }

  public static boolean valida(String texto) {
    try {
      return ler(texto) != null;
    } catch (Falha e) {
      return false;
    }
  }

  public static int idade(LocalDate nascimento) {
    return Period.between(nascimento, hoje()).getYears();
  }

  /** Quem faz 29 de fevereiro é lembrado no dia 28 nos anos comuns. */
  public static boolean aniversario(LocalDate nascimento, LocalDate dia) {
    return nascimento.withYear(dia.getYear()).equals(dia);
  }

  public static LocalDate obrigatoria(String texto) {
    LocalDate d = ler(texto);
    Falha.exigir(d != null);
    return d;
  }

  public static String texto(LocalDate d) {
    return d == null ? "" : d.toString();
  }
}
