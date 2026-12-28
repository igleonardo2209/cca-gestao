package br.com.cca.gestao.acesso.dominio;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;

class TotpTest {
  private static final byte[] SEGREDO = "12345678901234567890".getBytes(StandardCharsets.US_ASCII);

  /** Exemplos da RFC 6238, com 6 dígitos. */
  @Test
  void igualAoDosAplicativosDeCelular() {
    assertThat(Totp.codigo(SEGREDO, 59 / 30)).isEqualTo("287082");
    assertThat(Totp.codigo(SEGREDO, 1111111109L / 30)).isEqualTo("081804");
    assertThat(Totp.codigo(SEGREDO, 20000000000L / 30)).isEqualTo("353130");
    assertThat(Totp.base32(SEGREDO)).isEqualTo("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
    assertThat(Totp.base32("foob".getBytes(StandardCharsets.US_ASCII))).isEqualTo("MZXW6YQ");
  }

  @Test
  void codigoAntigoOuRepetidoNaoVale() {
    long p = Totp.passoAtual();
    assertThat(Totp.conferir(SEGREDO, Totp.codigo(SEGREDO, p), 0)).hasValue(p);
    assertThat(Totp.conferir(SEGREDO, Totp.codigo(SEGREDO, p), p + 1)).isEmpty();
    assertThat(Totp.conferir(SEGREDO, Totp.codigo(SEGREDO, p - 5), 0)).isEmpty();
  }
}
