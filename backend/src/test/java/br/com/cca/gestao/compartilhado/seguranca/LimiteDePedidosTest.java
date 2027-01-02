package br.com.cca.gestao.compartilhado.seguranca;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class LimiteDePedidosTest {
  @Test
  void quemTemUmEnderecoIpv6ContaPeloBlocoInteiro() {
    assertThat(Aparelho.rede("2001:db8:1:2::1")).isEqualTo(Aparelho.rede("2001:db8:1:2:ffff::9"));
    assertThat(Aparelho.rede("2001:db8:1:2::1")).isNotEqualTo(Aparelho.rede("2001:db8:1:3::1"));
    assertThat(Aparelho.rede("::ffff:10.0.0.7")).isEqualTo("10.0.0.7");
    assertThat(Aparelho.rede("10.0.0.7")).isNotEqualTo(Aparelho.rede("10.0.0.8"));
  }

  @Test
  void enderecosSemFimNaoOcupamAMemoriaToda() {
    LimiteDePedidos l = new LimiteDePedidos(2);
    // 100 mil endereços diferentes por segundo, todos dentro do mesmo minuto.
    int maior = 0;
    for (int i = 0; i < 400_000; i++) {
      l.aceita("x" + i, 1_000_000 + i / 100);
      maior = Math.max(maior, l.chaves());
    }
    assertThat(maior).isLessThan(250_000);
    assertThat(l.aceita("eu") && l.aceita("eu")).isTrue();
    assertThat(l.aceita("eu")).isFalse();
  }
}
