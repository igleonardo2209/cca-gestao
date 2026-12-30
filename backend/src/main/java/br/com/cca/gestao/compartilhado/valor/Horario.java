package br.com.cca.gestao.compartilhado.valor;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.util.List;

/**
 * Horário semanal.
 *
 * @param dia 1 é segunda e 6 é sábado
 */
public record Horario(
    @Min(1) @Max(6) int dia,
    @NotNull @Pattern(regexp = HORA) String inicio,
    @NotNull @Pattern(regexp = HORA) String fim) {
  private static final String HORA = "([01]\\d|2[0-3]):[0-5]\\d";

  public boolean emOrdem() {
    return inicio.compareTo(fim) < 0;
  }

  /** Terminar na hora em que o outro começa não é conflito. */
  public boolean sobrepoe(Horario o) {
    return dia == o.dia && inicio.compareTo(o.fim) < 0 && o.inicio.compareTo(fim) < 0;
  }

  public static boolean algumSobreposto(List<Horario> l) {
    for (int i = 0; i < l.size(); i++)
      for (int j = i + 1; j < l.size(); j++) if (l.get(i).sobrepoe(l.get(j))) return true;
    return false;
  }

  @Override
  public String toString() {
    return dia + " " + inicio + "–" + fim;
  }
}
