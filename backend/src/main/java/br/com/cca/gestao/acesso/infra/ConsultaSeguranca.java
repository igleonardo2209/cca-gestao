package br.com.cca.gestao.acesso.infra;

import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import br.com.cca.gestao.compartilhado.valor.Datas;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Leituras da página de segurança. */
@Repository
public class ConsultaSeguranca {
  /** Os mais recentes. A paginação entra com a ligação das telas (Fase 7). */
  private static final int LIMITE = 500;

  private static final DateTimeFormatter DIA = DateTimeFormatter.ofPattern("dd/MM/yyyy");
  private static final String ALERTAS =
      """
      SELECT a.id, a.tipo, a.em, a.aparelho, a.conclusao, a.tratado_em, c.nome, u.colaborador_id,
        q.nome AS por
      FROM alerta_seguranca a
      LEFT JOIN usuario u ON u.id = a.usuario_id LEFT JOIN colaborador c ON c.id = u.colaborador_id
      LEFT JOIN usuario t ON t.id = a.tratado_por LEFT JOIN colaborador q ON q.id = t.colaborador_id
      """;

  public record Tratado(String por, Instant em, String conclusao) {}

  public record Alerta(
      long id, String tipo, Instant em, Map<String, String> dados, String rota, Tratado tratado) {}

  /**
   * @param rota o que foi tentado, quando o acesso foi negado
   */
  public record Acesso(
      long id, Instant em, String quem, String evento, String aparelho, String rota) {}

  public record Auditado(
      long id,
      Instant em,
      String por,
      Cargo cargo,
      String acao,
      String modulo,
      String registro,
      String rota,
      String aparelho,
      JsonNode campos) {}

  public record Numeros(long usuarios, long comDoisFatores, long bloqueadas) {}

  private final JdbcClient banco;
  private final JsonMapper json;

  ConsultaSeguranca(JdbcClient banco, JsonMapper json) {
    this.banco = banco;
    this.json = json;
  }

  public Numeros numeros() {
    return banco
        .sql(
            """
            SELECT count(*) AS todos, count(*) FILTER (WHERE u.dois_fatores) AS dois,
              count(*) FILTER (WHERE u.bloqueado AND coalesce(u.bloqueado_ate > now(), true))
                AS bloqueadas
            FROM usuario u JOIN colaborador c ON c.id = u.colaborador_id WHERE u.ativo AND c.ativo
            """)
        .query((r, n) -> new Numeros(r.getLong(1), r.getLong(2), r.getLong(3)))
        .single();
  }

  public List<Alerta> alertas() {
    return banco.sql(ALERTAS + " ORDER BY a.id DESC LIMIT " + LIMITE).query(this::lerAlerta).list();
  }

  public Optional<Alerta> alerta(long id) {
    return banco.sql(ALERTAS + " WHERE a.id = ?").param(id).query(this::lerAlerta).optional();
  }

  /** Só grava se ainda não foi tratado. */
  public boolean tratar(long id, long usuarioId, String conclusao) {
    return banco
            .sql(
                """
                UPDATE alerta_seguranca SET tratado_por = ?, tratado_em = now(), conclusao = ?
                WHERE id = ? AND tratado_em IS NULL
                """)
            .params(usuarioId, conclusao, id)
            .update()
        > 0;
  }

  public List<Acesso> acessos() {
    return banco
        .sql(
            """
            SELECT l.id, l.em, coalesce(c.nome, '') AS quem, l.evento, l.aparelho, l.rota
            FROM acesso_log l
            LEFT JOIN usuario u ON u.id = l.usuario_id LEFT JOIN colaborador c ON c.id = u.colaborador_id
            ORDER BY l.id DESC LIMIT
            """
                + LIMITE)
        .query((r, n) ->
            new Acesso(
                r.getLong("id"),
                r.getTimestamp("em").toInstant(),
                r.getString("quem"),
                r.getString("evento"),
                r.getString("aparelho"),
                r.getString("rota")))
        .list();
  }

  /** O nome da pessoa é buscado agora, e some junto com a anonimização. */
  public List<Auditado> auditoria() {
    return banco
        .sql(
            """
            SELECT a.*, a.campos::text AS mudancas, coalesce(q.nome, 'Servidor') AS por,
              coalesce(p.nome || ' (' || p.codigo || ')', al.nome || ' (' || al.codigo || ')', re.nome)
                AS pessoa
            FROM auditoria a
            LEFT JOIN usuario u ON u.id = a.usuario_id LEFT JOIN colaborador q ON q.id = u.colaborador_id
            LEFT JOIN colaborador p ON a.pessoa_tipo = 'equipe' AND p.id = a.pessoa_id
            LEFT JOIN aluno al ON a.pessoa_tipo = 'alunos' AND al.id = a.pessoa_id
            LEFT JOIN responsavel re ON a.pessoa_tipo = 'responsaveis' AND re.id = a.pessoa_id
            ORDER BY a.id DESC LIMIT
            """
                + LIMITE)
        .query(this::lerAuditado)
        .list();
  }

  /** Mudanças de um registro só, da mais nova para a mais antiga. */
  public List<Auditado> historico(String tipo, String id) {
    return banco
        .sql(
            """
            SELECT a.*, a.campos::text AS mudancas, coalesce(q.nome, 'Servidor') AS por, NULL AS pessoa
            FROM auditoria a
            LEFT JOIN usuario u ON u.id = a.usuario_id LEFT JOIN colaborador q ON q.id = u.colaborador_id
            WHERE a.registro_tipo = ? AND a.registro_id = ? AND a.acao = 'ALTEROU'
            ORDER BY a.id DESC LIMIT
            """
                + LIMITE)
        .params(tipo, id)
        .query(this::lerAuditado)
        .list();
  }

  private Auditado lerAuditado(ResultSet r, int n) throws SQLException {
    String cargo = r.getString("cargo");
    return new Auditado(
        r.getLong("id"),
        r.getTimestamp("em").toInstant(),
        r.getString("por"),
        cargo == null ? null : Cargo.valueOf(cargo),
        r.getString("acao"),
        r.getString("modulo"),
        Stream.of(r.getString("pessoa"), r.getString("texto"))
            .filter(s -> s != null && !s.isEmpty())
            .collect(Collectors.joining(" · ")),
        r.getString("rota"),
        r.getString("aparelho"),
        json.readTree(r.getString("mudancas")));
  }

  private Alerta lerAlerta(ResultSet r, int n) throws SQLException {
    String nome = r.getString("nome");
    Timestamp tratado = r.getTimestamp("tratado_em");
    return new Alerta(
        r.getLong("id"),
        r.getString("tipo"),
        r.getTimestamp("em").toInstant(),
        dados(nome, r),
        nome != null
            ? "/usuarios/" + r.getLong("colaborador_id")
            : r.getString("tipo").equals("BACKUP_FALHOU") ? "/seguranca/backups" : null,
        tratado == null
            ? null
            : new Tratado(r.getString("por"), tratado.toInstant(), r.getString("conclusao")));
  }

  /** De uma conta, de um aparelho, ou do próprio servidor: aí o que conta é o dia. */
  private static Map<String, String> dados(String nome, ResultSet r) throws SQLException {
    if (nome != null) return Map.of("nome", nome);
    String aparelho = r.getString("aparelho");
    if (aparelho != null) return Map.of("aparelho", aparelho);
    return Map.of("data", DIA.format(r.getTimestamp("em").toInstant().atZone(Datas.ZONA)));
  }
}
