package br.com.cca.gestao.compartilhado.seguranca;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.TreeSet;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * As telas e o servidor precisam falar das mesmas permissões. O arquivo é conferido dos dois lados:
 * aqui e em {@code frontend/src/mock/contrato.spec.ts}.
 */
class CatalogoTest {
  private static JsonNode telas() throws Exception {
    return new JsonMapper()
        .readTree(Files.readString(Path.of("src/test/resources/permissoes-das-telas.json")));
  }

  @Test
  void igualAoDasTelas() throws Exception {
    JsonNode catalogo = telas().path("catalogo");
    assertThat(catalogo).hasSize(Permissoes.CATALOGO.size());
    for (int i = 0; i < catalogo.size(); i++) {
      JsonNode t = catalogo.get(i);
      var somente = new TreeSet<Cargo>();
      t.path("somente").forEach(c -> somente.add(Cargo.valueOf(c.asString())));
      Permissao p = Permissoes.CATALOGO.get(i);
      assertThat(p.codigo()).isEqualTo(t.path("codigo").asString());
      assertThat(p.porTurma()).as(p.codigo()).isEqualTo(t.path("porTurma").asBoolean(false));
      assertThat(p.todasTurmas()).as(p.codigo()).isEqualTo(t.path("todasTurmas").asBoolean(false));
      assertThat(p.requer()).as(p.codigo()).isEqualTo(t.path("requer").asString(null));
      if (t.has("somente")) assertThat(p.somente()).as(p.codigo()).isEqualTo(somente);
      else assertThat(p.somente()).as(p.codigo()).isNull();
    }
  }

  @Test
  void oPontoDePartidaDeCadaCargoCabeNele() throws Exception {
    for (var c : telas().path("padrao").properties()) {
      var dadas = new TreeSet<String>();
      c.getValue().path("permissoes").forEach(p -> dadas.add(p.asString()));
      var alcance = Alcance.valueOf(c.getValue().path("alcance").asString());
      for (String p : dadas)
        assertThat(Permissoes.achar(p).orElseThrow().cabe(Cargo.valueOf(c.getKey()), alcance, dadas))
            .as(c.getKey() + " " + p)
            .isTrue();
    }
  }

  @Test
  void quemCoordenaEDaAulaSoFazChamadaNasPropriasTurmas() {
    var p =
        Permissoes.expandir(
            Cargo.COORDENACAO_PROFESSOR,
            Alcance.TODOS,
            java.util.List.of("frequencia:ver", "chamada:registrar"));
    assertThat(p).containsEntry("frequencia:ver", Alcance.TODOS);
    assertThat(p).containsEntry("chamada:registrar", Alcance.PROPRIAS_TURMAS);
  }
}
