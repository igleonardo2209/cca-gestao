package br.com.cca.gestao.dashboard.aplicacao;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.stream.Stream;

/** De quando até hoje os gráficos olham. Nos períodos longos, cada ponto é um mês. */
enum Periodo {
  MES("30", false),
  TRIMESTRE("90", false),
  SEMESTRE("180", true),
  ANO_LETIVO("ano", true),
  DOZE_MESES("365", true);

  record Intervalo(LocalDate de, LocalDate ate) {
    boolean tem(LocalDate dia) {
      return !dia.isBefore(de) && !dia.isAfter(ate);
    }
  }

  final String id;
  final boolean mensal;

  Periodo(String id, boolean mensal) {
    this.id = id;
    this.mensal = mensal;
  }

  static Optional<Periodo> de(String id) {
    return Stream.of(values()).filter(p -> p.id.equals(id)).findFirst();
  }

  LocalDate inicio(LocalDate hoje) {
    return switch (this) {
      case MES -> hoje.minusDays(29);
      case TRIMESTRE -> hoje.minusDays(89);
      case SEMESTRE -> hoje.withDayOfMonth(1).minusMonths(5);
      case ANO_LETIVO -> hoje.withDayOfYear(1);
      case DOZE_MESES -> hoje.withDayOfMonth(1).minusYears(1);
    };
  }

  /** Meses, ou semanas de segunda a domingo, cortados no começo e no fim do período. */
  List<Intervalo> intervalos(LocalDate hoje) {
    List<Intervalo> l = new ArrayList<>();
    for (LocalDate d = inicio(hoje); !d.isAfter(hoje); d = l.getLast().ate.plusDays(1)) {
      LocalDate fim =
          d.with(
              mensal
                  ? TemporalAdjusters.lastDayOfMonth()
                  : TemporalAdjusters.nextOrSame(DayOfWeek.SUNDAY));
      l.add(new Intervalo(d, fim.isBefore(hoje) ? fim : hoje));
    }
    return l;
  }
}
