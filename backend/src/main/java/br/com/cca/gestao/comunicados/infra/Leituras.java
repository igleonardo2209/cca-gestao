package br.com.cca.gestao.comunicados.infra;

import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Quem confirmou a leitura de cada comunicado. */
@Repository
public class Leituras {
  /**
   * @param liberado ainda entra no sistema
   */
  public record Leitor(long usuarioId, String nome, Cargo cargo, boolean liberado) {}

  private final JdbcClient banco;

  Leituras(JdbcClient banco) {
    this.banco = banco;
  }

  public void confirmar(long comunicadoId, long usuarioId, Instant em) {
    banco
        .sql(
            """
            INSERT INTO comunicado_leitura (comunicado_id, usuario_id, em) VALUES (?, ?, ?)
            ON CONFLICT (comunicado_id, usuario_id) DO UPDATE SET em = excluded.em
            """)
        .params(comunicadoId, usuarioId, Timestamp.from(em))
        .update();
  }

  /** Por comunicado. */
  public Map<Long, Instant> da(long usuarioId) {
    Map<Long, Instant> m = new HashMap<>();
    banco
        .sql("SELECT comunicado_id, em FROM comunicado_leitura WHERE usuario_id = ?")
        .param(usuarioId)
        .query(r -> {
          m.put(r.getLong(1), r.getTimestamp(2).toInstant());
        });
    return m;
  }

  /** Por comunicado e, dentro dele, por usuário. */
  public Map<Long, Map<Long, Instant>> todas() {
    Map<Long, Map<Long, Instant>> m = new HashMap<>();
    banco
        .sql("SELECT comunicado_id, usuario_id, em FROM comunicado_leitura")
        .query(r -> {
          m.computeIfAbsent(r.getLong(1), k -> new HashMap<>())
              .put(r.getLong(2), r.getTimestamp(3).toInstant());
        });
    return m;
  }

  /** Por usuário. */
  public Map<Long, Instant> doComunicado(long id) {
    Map<Long, Instant> m = new HashMap<>();
    banco
        .sql("SELECT usuario_id, em FROM comunicado_leitura WHERE comunicado_id = ?")
        .param(id)
        .query(r -> {
          m.put(r.getLong(1), r.getTimestamp(2).toInstant());
        });
    return m;
  }

  public List<Leitor> leitores() {
    return banco
        .sql(
            """
            SELECT u.id, c.nome, u.cargo, u.ativo AND c.ativo AS liberado
            FROM usuario u JOIN colaborador c ON c.id = u.colaborador_id
            WHERE u.cargo <> 'PAINEL'
            """)
        .query((r, n) ->
            new Leitor(
                r.getLong("id"),
                r.getString("nome"),
                Cargo.valueOf(r.getString("cargo")),
                r.getBoolean("liberado")))
        .list();
  }
}
