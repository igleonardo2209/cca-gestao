package br.com.cca.gestao.configuracao.infra;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Cada parte das configurações é uma linha, com o conteúdo em JSON. */
@Repository
public class ConfiguracaoNoBanco {
  public record Registro(String secao, Instant em, String por, JsonNode mudancas) {}

  private final JdbcClient banco;
  private final JsonMapper json;

  ConfiguracaoNoBanco(JdbcClient banco, JsonMapper json) {
    this.banco = banco;
    this.json = json;
  }

  public Optional<JsonNode> ler(String chave) {
    return banco
        .sql("SELECT valor::text FROM configuracao WHERE chave = ?")
        .param(chave)
        .query(String.class)
        .optional()
        .map(json::readTree);
  }

  public <T> Optional<T> ler(String chave, Class<T> tipo) {
    return ler(chave).map(v -> json.treeToValue(v, tipo));
  }

  public void gravar(String chave, Object valor) {
    banco
        .sql(
            """
            INSERT INTO configuracao (chave, valor) VALUES (?, ?::jsonb)
            ON CONFLICT (chave) DO UPDATE SET valor = EXCLUDED.valor, atualizado_em = now()
            """)
        .params(chave, json.writeValueAsString(valor))
        .update();
  }

  public void anotar(String secao, List<?> mudancas, String por) {
    banco
        .sql("INSERT INTO mudanca_configuracao (secao, mudancas, por) VALUES (?, ?::jsonb, ?)")
        .params(secao, json.writeValueAsString(mudancas), por)
        .update();
  }

  /** Da mais nova para a mais antiga. */
  public List<Registro> historico() {
    return banco
        .sql(
            """
            SELECT secao, em, por, mudancas::text FROM mudanca_configuracao
            ORDER BY id DESC LIMIT 500
            """)
        .query((r, n) ->
            new Registro(
                r.getString("secao"),
                r.getTimestamp("em").toInstant(),
                r.getString("por"),
                json.readTree(r.getString("mudancas"))))
        .list();
  }
}
