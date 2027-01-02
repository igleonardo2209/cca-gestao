package br.com.cca.gestao.dashboard.aplicacao;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.dashboard.aplicacao.Periodo.Intervalo;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;

/** As mesmas datas conferidas nas telas, em {@code painel.spec.ts}. */
class PeriodoTest {
  private static final LocalDate HOJE = LocalDate.parse("2027-03-10");

  private static List<String> comecos(String id) {
    return Periodo.de(id).orElseThrow().intervalos(HOJE).stream()
        .map(i -> i.de().toString())
        .toList();
  }

  @Test
  void semanasNosCurtosEMesesNosLongos() {
    assertThat(comecos("30"))
        .containsExactly("2027-02-09", "2027-02-15", "2027-02-22", "2027-03-01", "2027-03-08");
    assertThat(comecos("ano")).containsExactly("2027-01-01", "2027-02-01", "2027-03-01");
    assertThat(comecos("180")).hasSize(6).startsWith("2026-10-01");
    assertThat(comecos("365")).hasSize(13).startsWith("2026-03-01");
    assertThat(comecos("90")).startsWith("2026-12-11", "2026-12-14");
    assertThat(Periodo.de("9")).isEmpty();
  }

  @Test
  void intervalosSemBuracoAteHoje() {
    for (Periodo p : Periodo.values())
      for (LocalDate hoje = HOJE; hoje.isBefore(HOJE.plusDays(400)); hoje = hoje.plusDays(1)) {
        LocalDate espera = p.inicio(hoje);
        for (Intervalo i : p.intervalos(hoje)) {
          assertThat(i.de()).isEqualTo(espera);
          assertThat(i.ate()).isAfterOrEqualTo(i.de());
          espera = i.ate().plusDays(1);
        }
        assertThat(espera).isEqualTo(hoje.plusDays(1));
      }
  }

  @Test
  void aniversarioDe29DeFevereiro() {
    LocalDate n = LocalDate.parse("2008-02-29");
    assertThat(Datas.aniversario(n, LocalDate.parse("2027-02-28"))).isTrue();
    assertThat(Datas.aniversario(n, LocalDate.parse("2027-03-01"))).isFalse();
    assertThat(Datas.aniversario(n, LocalDate.parse("2028-02-28"))).isFalse();
    assertThat(Datas.aniversario(n, LocalDate.parse("2028-02-29"))).isTrue();
  }
}
