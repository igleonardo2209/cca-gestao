package br.com.cca.gestao.acesso.infra;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

/** Histórico que aparece na ficha do acesso. */
@Repository
public class Movimentos {
  public record Movimento(String tipo, Map<String, String> dados, Instant em, String por) {}

  private final JdbcClient banco;
  private final JsonMapper json;

  Movimentos(JdbcClient banco, JsonMapper json) {
    this.banco = banco;
    this.json = json;
  }

  public void anotar(long usuarioId, String tipo, Map<String, String> dados, String por) {
    banco
        .sql(
            "INSERT INTO usuario_movimento (usuario_id, tipo, dados, por) VALUES (?, ?, ?::jsonb,"
                + " ?)")
        .params(usuarioId, tipo, json.writeValueAsString(dados), por)
        .update();
  }

  public List<Movimento> de(long usuarioId) {
    return banco
        .sql(
            "SELECT tipo, dados::text, em, por FROM usuario_movimento WHERE usuario_id = ? ORDER BY"
                + " id")
        .param(usuarioId)
        .query((r, n) ->
            new Movimento(
                r.getString("tipo"),
                json.readValue(r.getString("dados"), new TypeReference<Map<String, String>>() {}),
                r.getTimestamp("em").toInstant(),
                r.getString("por")))
        .list();
  }
}
