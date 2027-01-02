package br.com.cca.gestao.dashboard.infra;

import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.json.JsonMapper;

/** O que cada pessoa escolheu ver no dashboard. É gosto pessoal: fica fora da auditoria. */
@Repository
public class EscolhasNoBanco {
  private final JdbcClient banco;
  private final JsonMapper json;

  EscolhasNoBanco(JdbcClient banco, JsonMapper json) {
    this.banco = banco;
    this.json = json;
  }

  public <T> Optional<T> ler(long usuarioId, Class<T> tipo) {
    return banco
        .sql("SELECT escolhas::text FROM dashboard_escolha WHERE usuario_id = ?")
        .param(usuarioId)
        .query(String.class)
        .optional()
        .map(v -> json.readValue(v, tipo));
  }

  public void gravar(long usuarioId, Object escolhas) {
    banco
        .sql(
            """
            INSERT INTO dashboard_escolha (usuario_id, escolhas) VALUES (?, ?::jsonb)
            ON CONFLICT (usuario_id) DO UPDATE SET escolhas = excluded.escolhas
            """)
        .params(usuarioId, json.writeValueAsString(escolhas))
        .update();
  }

  public void apagar(long usuarioId) {
    banco.sql("DELETE FROM dashboard_escolha WHERE usuario_id = ?").param(usuarioId).update();
  }
}
