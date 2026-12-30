package br.com.cca.gestao.anoletivo;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.cca.gestao.apoio.ComServidor;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import java.util.Map;
import org.junit.jupiter.api.Test;

class AnosTest extends ComServidor {
  private static Map<String, Object> ano(int ano, String inicio, String fim) {
    return Map.of("ano", ano, "inicio", inicio, "fim", fim);
  }

  @Test
  void soADirecaoCadastraComDatasDoProprioAnoESemRepetir() {
    var d = como(Cargo.DIRECAO);
    var bom = ano(2027, "2027-02-01", "2027-12-15");
    assertThat(como(Cargo.SECRETARIA).pedir("POST", "/api/anos", bom).status()).isEqualTo(403);
    assertThat(d.pedir("POST", "/api/anos", bom).status()).isEqualTo(200);
    assertThat(d.pedir("POST", "/api/anos", bom).codigo()).isEqualTo("ano_repetido");
    for (var ruim :
        new Object[] {
          ano(2028, "2027-02-01", "2028-12-15"),
          ano(2028, "2028-12-15", "2028-02-01"),
          ano(2028, "2028-02-30", "2028-12-15"),
          ano(1999, "1999-02-01", "1999-12-15")
        }) assertThat(d.pedir("POST", "/api/anos", ruim).status()).isEqualTo(400);
    d.pedir("POST", "/api/anos", ano(2028, "2028-02-01", "2028-12-15"));
    // Na alteração vale o ano do endereço.
    var r = d.pedir("PUT", "/api/anos/2027", ano(2028, "2027-01-20", "2027-12-10"));
    assertThat(r.corpo().path("inicio").asString()).isEqualTo("2027-01-20");
    assertThat(d.pedir("PUT", "/api/anos/2030", bom).status()).isEqualTo(404);
    var l = como(Cargo.PROFESSOR).get("/api/anos").corpo();
    assertThat(l).hasSize(2);
    assertThat(l.get(0).path("ano").asInt()).isEqualTo(2028);
    assertThat(contar("auditoria WHERE registro_tipo = 'ano'")).isEqualTo(3);
  }
}
