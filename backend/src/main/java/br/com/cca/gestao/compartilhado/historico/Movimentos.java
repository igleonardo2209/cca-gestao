package br.com.cca.gestao.compartilhado.historico;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

/** Linha do tempo que aparece nas fichas. A auditoria completa é outra coisa e só a direção vê. */
@Repository
public class Movimentos {
  /** De que ficha é o histórico. */
  public enum Ficha {
    USUARIO,
    EQUIPE,
    ALUNO,
    TURMA
  }

  public record Movimento(String tipo, Map<String, String> dados, Instant em, String por) {}

  private final JdbcClient banco;
  private final JsonMapper json;

  Movimentos(JdbcClient banco, JsonMapper json) {
    this.banco = banco;
    this.json = json;
  }

  public void anotar(Ficha ficha, long id, String tipo, Map<String, String> dados, String por) {
    banco
        .sql(
            """
            INSERT INTO movimento (ficha, ficha_id, tipo, dados, por) VALUES (?, ?, ?, ?::jsonb, ?)
            """)
        .params(ficha.name(), id, tipo, json.writeValueAsString(dados), por)
        .update();
  }

  /** Fica o que aconteceu e quando, sem os detalhes. */
  public void esquecerAluno(long id) {
    banco
        .sql("DELETE FROM movimento WHERE ficha = 'ALUNO' AND ficha_id = ? AND tipo = 'FOTO'")
        .param(id)
        .update();
    banco
        .sql("UPDATE movimento SET dados = '{}' WHERE ficha = 'ALUNO' AND ficha_id = ?")
        .param(id)
        .update();
  }

  /** Na linha do tempo das turmas em que o aluno passou. */
  public void trocarNomeDoAluno(Collection<Long> turmas, Collection<String> nomes, String novo) {
    if (turmas.isEmpty() || nomes.isEmpty()) return;
    banco
        .sql(
            """
            UPDATE movimento SET dados = jsonb_set(dados, '{aluno}', to_jsonb(:novo::text))
            WHERE ficha = 'TURMA' AND ficha_id IN (:turmas) AND dados->>'aluno' IN (:nomes)
            """)
        .param("novo", novo)
        .param("turmas", turmas)
        .param("nomes", nomes)
        .update();
  }

  public List<Movimento> de(Ficha ficha, long id) {
    return todos(ficha, List.of(id)).getOrDefault(id, List.of());
  }

  /** Uma linha de uma ficha qualquer. */
  public record DaFicha(Ficha ficha, long fichaId, Movimento movimento) {}

  /**
   * Os últimos registros, do mais novo para o mais antigo.
   *
   * @param alunos se entram os dos alunos
   * @param turmas as que entram
   */
  public List<DaFicha> ultimos(boolean alunos, Collection<Long> turmas, int quantos) {
    return banco
        .sql(
            """
            SELECT ficha, ficha_id, tipo, dados::text, em, por FROM movimento
            WHERE (ficha = 'ALUNO' AND :alunos) OR (ficha = 'TURMA' AND ficha_id IN (:turmas))
            ORDER BY id DESC LIMIT :quantos
            """)
        .param("alunos", alunos)
        // Lista vazia não é aceita no IN, e nenhuma ficha tem o número zero.
        .param("turmas", turmas.isEmpty() ? List.of(0L) : turmas)
        .param("quantos", quantos)
        .query((r, n) ->
            new DaFicha(Ficha.valueOf(r.getString("ficha")), r.getLong("ficha_id"), movimento(r)))
        .list();
  }

  public record Marco(String tipo, Instant em) {}

  /** Só os registros destes tipos, do mais antigo para o mais novo, por ficha. */
  public Map<Long, List<Marco>> marcos(Ficha ficha, Collection<String> tipos) {
    Map<Long, List<Marco>> l = new HashMap<>();
    banco
        .sql(
            "SELECT ficha_id, tipo, em FROM movimento WHERE ficha = :ficha AND tipo IN (:tipos)"
                + " ORDER BY id")
        .param("ficha", ficha.name())
        .param("tipos", tipos)
        .query(r -> {
          l.computeIfAbsent(r.getLong("ficha_id"), x -> new ArrayList<>())
              .add(new Marco(r.getString("tipo"), r.getTimestamp("em").toInstant()));
        });
    return l;
  }

  private Movimento movimento(ResultSet r) throws SQLException {
    return new Movimento(
        r.getString("tipo"),
        json.readValue(r.getString("dados"), new TypeReference<Map<String, String>>() {}),
        r.getTimestamp("em").toInstant(),
        r.getString("por"));
  }

  /** De várias fichas em uma consulta só. */
  public Map<Long, List<Movimento>> todos(Ficha ficha, List<Long> ids) {
    Map<Long, List<Movimento>> l = new HashMap<>();
    if (ids.isEmpty()) return l;
    banco
        .sql(
            """
            SELECT ficha_id, tipo, dados::text, em, por FROM movimento
            WHERE ficha = :ficha AND ficha_id IN (:ids) ORDER BY id
            """)
        .param("ficha", ficha.name())
        .param("ids", ids)
        .query(r -> {
          l.computeIfAbsent(r.getLong("ficha_id"), x -> new ArrayList<>()).add(movimento(r));
        });
    return l;
  }
}
