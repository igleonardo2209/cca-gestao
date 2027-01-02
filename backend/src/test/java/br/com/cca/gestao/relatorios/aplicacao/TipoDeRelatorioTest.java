package br.com.cca.gestao.relatorios.aplicacao;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** O arquivo é conferido dos dois lados: aqui e em {@code frontend/src/mock/contrato.spec.ts}. */
class TipoDeRelatorioTest {
  @Test
  void exigeAsMesmasPermissoesDasTelas() throws Exception {
    JsonNode telas =
        new JsonMapper()
            .readTree(Files.readString(Path.of("src/test/resources/relatorios-das-telas.json")));
    assertThat(telas).hasSize(TipoDeRelatorio.values().length);
    for (JsonNode t : telas) {
      TipoDeRelatorio tipo = TipoDeRelatorio.de(t.path("id").asString()).orElseThrow();
      assertThat(tipo.exige())
          .as(tipo.id())
          .isEqualTo(t.path("exige").valueStream().map(JsonNode::asString).toList());
      assertThat(tipo.comPeriodo()).as(tipo.id()).isEqualTo(t.path("periodo").asBoolean());
    }
  }
}
