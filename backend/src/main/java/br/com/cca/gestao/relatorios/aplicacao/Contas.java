package br.com.cca.gestao.relatorios.aplicacao;

import br.com.cca.gestao.compartilhado.valor.Decimais;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.CollationKey;
import java.text.Collator;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

final class Contas {
  private Contas() {}

  /** Em %, sem arredondar; {@code null} quando não há total. */
  static Double parte(long n, long total) {
    return total == 0 ? null : n * 100.0 / total;
  }

  /** Com duas casas, como no boletim; {@code null} sem valores. */
  static BigDecimal media(Collection<BigDecimal> l) {
    if (l.isEmpty()) return null;
    BigDecimal soma = l.stream().reduce(BigDecimal.ZERO, BigDecimal::add);
    return Decimais.limpo(soma.divide(BigDecimal.valueOf(l.size()), 2, RoundingMode.HALF_UP));
  }

  /** Ordem alfabética em português. Cada nome é preparado uma vez: há listas de dezenas de mil. */
  static Comparator<String> alfabetica() {
    Collator c = Collator.getInstance(Locale.of("pt", "BR"));
    Map<String, CollationKey> prontos = new HashMap<>();
    return Comparator.comparing(v -> prontos.computeIfAbsent(v, c::getCollationKey));
  }
}
