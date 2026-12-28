package br.com.cca.gestao.compartilhado.seguranca;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.Base64;
import org.junit.jupiter.api.Test;

class CifraTest {
  private final Cifra cifra = new Cifra(Base64.getEncoder().encodeToString(new byte[32]));

  @Test
  void vaiEVoltaSoParaOMesmoDono() {
    byte[] claro = {1, 2, 3};
    byte[] a = cifra.cifrar(claro, "totp:1");
    assertThat(cifra.decifrar(a, "totp:1")).isEqualTo(claro);
    assertThat(cifra.cifrar(claro, "totp:1")).isNotEqualTo(a);
    assertThatThrownBy(() -> cifra.decifrar(a, "totp:2")).isInstanceOf(IllegalStateException.class);
    a[a.length - 1] ^= 1;
    assertThatThrownBy(() -> cifra.decifrar(a, "totp:1")).isInstanceOf(IllegalStateException.class);
  }

  @Test
  void chaveFracaNaoLigaOSistema() {
    for (String ruim : new String[] {"", "curta", "YWJj", "não é base64"})
      assertThatThrownBy(() -> new Cifra(ruim)).isInstanceOf(IllegalStateException.class);
  }

  @Test
  void limiteDePedidosPorMinuto() {
    var l = new LimiteDePedidos(2);
    assertThat(l.aceita("a", 0)).isTrue();
    assertThat(l.aceita("a", 1)).isTrue();
    assertThat(l.aceita("a", 2)).isFalse();
    assertThat(l.aceita("b", 2)).isTrue();
    assertThat(l.aceita("a", 60_000)).isTrue();
  }

  @Test
  void aparelhoSoTemNomesConhecidos() {
    assertThat(Aparelho.nomear("Mozilla/5.0 (Windows NT 10) Chrome/140 Safari/537 Edg/140"))
        .isEqualTo("Edge · Windows");
    assertThat(Aparelho.nomear("<script>alert(1)</script>")).isEqualTo("Navegador");
    assertThat(Aparelho.nomear(null)).isEqualTo("Navegador");
  }
}
