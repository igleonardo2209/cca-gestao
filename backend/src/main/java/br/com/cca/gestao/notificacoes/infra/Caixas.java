package br.com.cca.gestao.notificacoes.infra;

import br.com.cca.gestao.compartilhado.avisos.Aviso;
import br.com.cca.gestao.compartilhado.seguranca.Alcance;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import br.com.cca.gestao.compartilhado.seguranca.Permissoes;
import java.sql.Array;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

/** As notificações de cada pessoa. */
@Repository
public class Caixas {
  public record Guardada(
      long id,
      Aviso.Tipo tipo,
      String texto,
      Map<String, String> dados,
      String rota,
      Instant em,
      boolean lida) {}

  /** Quem pode receber avisos agora. */
  public record Pessoa(
      long usuarioId,
      long colaboradorId,
      Cargo cargo,
      Map<String, Alcance> permissoes,
      Set<Aviso.Tipo> desligados) {}

  private final JdbcClient banco;
  private final JsonMapper json;

  Caixas(JdbcClient banco, JsonMapper json) {
    this.banco = banco;
    this.json = json;
  }

  /** Acesso desativado, ou pessoa desligada da escola, não recebe. O painel da TV também não. */
  public List<Pessoa> pessoas() {
    return banco
        .sql(
            """
            SELECT u.id, u.colaborador_id, u.cargo, p.alcance, p.permissoes,
              coalesce(a.desligados, '{}') AS desligados
            FROM usuario u JOIN colaborador c ON c.id = u.colaborador_id
            JOIN perfil p ON p.cargo = u.cargo LEFT JOIN central_avisos a ON a.usuario_id = u.id
            WHERE u.ativo AND c.ativo AND u.cargo <> 'PAINEL' ORDER BY u.id
            """)
        .query((r, n) ->
            new Pessoa(
                r.getLong("id"),
                r.getLong("colaborador_id"),
                Cargo.valueOf(r.getString("cargo")),
                Permissoes.expandir(
                    Cargo.valueOf(r.getString("cargo")),
                    Alcance.valueOf(r.getString("alcance")),
                    textos(r.getArray("permissoes"))),
                tipos(r)))
        .list();
  }

  public void entregar(Collection<Long> usuarios, Aviso a) {
    if (usuarios.isEmpty()) return;
    banco
        .sql(
            """
            INSERT INTO notificacao (usuario_id, tipo, texto, dados, rota, chaves)
            SELECT u, ?, ?, ?::jsonb, ?, ? FROM unnest(?) WITH ORDINALITY x(u, n) ORDER BY n
            """)
        .params(
            a.tipo().name(),
            a.texto(),
            json.writeValueAsString(a.dados()),
            a.rota(),
            a.chaves().toArray(String[]::new),
            usuarios.toArray(Long[]::new))
        .update();
  }

  /**
   * @param usuarioId {@code null} para todos
   */
  public void darBaixa(String chave, Long usuarioId) {
    banco
        .sql(
            """
            UPDATE notificacao SET lida = true, chaves = array_remove(chaves, :chave::text)
            WHERE chaves @> ARRAY[:chave]::text[]
              AND (:usuario::bigint IS NULL OR usuario_id = :usuario::bigint)
            """)
        .param("chave", chave)
        .param("usuario", usuarioId)
        .update();
  }

  public void darBaixaNosCargos(String chave, Collection<Cargo> cargos) {
    banco
        .sql(
            """
            UPDATE notificacao SET lida = true, chaves = array_remove(chaves, :chave::text)
            WHERE chaves @> ARRAY[:chave]::text[]
              AND usuario_id IN (SELECT id FROM usuario WHERE cargo IN (:cargos))
            """)
        .param("chave", chave)
        .param("cargos", cargos.stream().map(Enum::name).toList())
        .update();
  }

  public void marcarLido(String chave, long usuarioId) {
    banco
        .sql(
            "UPDATE notificacao SET lida = true WHERE usuario_id = ? AND chaves @>"
                + " ARRAY[?]::text[]")
        .params(usuarioId, chave)
        .update();
  }

  public void retirar(String chave) {
    banco.sql("DELETE FROM notificacao WHERE chaves @> ARRAY[?]::text[]").param(chave).update();
  }

  /**
   * Segura a central da pessoa até o fim da transação: duas abas abertas não avisam em dobro.
   *
   * @return a última conferência; {@code null} se nunca houve
   */
  public Instant travar(long usuarioId) {
    banco
        .sql("INSERT INTO central_avisos (usuario_id) VALUES (?) ON CONFLICT DO NOTHING")
        .param(usuarioId)
        .update();
    var em =
        banco
            .sql("SELECT conferida_em FROM central_avisos WHERE usuario_id = ? FOR UPDATE")
            .param(usuarioId)
            .query((r, n) -> java.util.Optional.ofNullable(r.getTimestamp(1)))
            .single();
    return em.map(java.sql.Timestamp::toInstant).orElse(null);
  }

  /**
   * @param em {@code null} faz conferir de novo na próxima consulta
   */
  public void conferida(long usuarioId, Instant em) {
    banco
        .sql("UPDATE central_avisos SET conferida_em = ? WHERE usuario_id = ?")
        .params(em == null ? null : java.sql.Timestamp.from(em), usuarioId)
        .update();
  }

  public Set<String> chaves(long usuarioId) {
    return new HashSet<>(
        banco
            .sql("SELECT DISTINCT unnest(chaves) FROM notificacao WHERE usuario_id = ?")
            .param(usuarioId)
            .query(String.class)
            .list());
  }

  /** Da mais nova para a mais antiga. */
  public List<Guardada> ultimas(long usuarioId, int quantas) {
    return banco
        .sql(
            """
            SELECT id, tipo, texto, dados::text AS dados, rota, em, lida FROM notificacao
            WHERE usuario_id = ? ORDER BY id DESC LIMIT ?
            """)
        .params(usuarioId, quantas)
        .query((r, n) ->
            new Guardada(
                r.getLong("id"),
                Aviso.Tipo.valueOf(r.getString("tipo")),
                r.getString("texto"),
                json.readValue(r.getString("dados"), new TypeReference<Map<String, String>>() {}),
                r.getString("rota"),
                r.getTimestamp("em").toInstant(),
                r.getBoolean("lida")))
        .list();
  }

  public long naoLidas(long usuarioId) {
    return banco
        .sql("SELECT count(*) FROM notificacao WHERE usuario_id = ? AND NOT lida")
        .param(usuarioId)
        .query(Long.class)
        .single();
  }

  /**
   * @return falso se não existe ou é de outra pessoa
   */
  public boolean marcar(long usuarioId, long id, boolean lida) {
    return banco
            .sql("UPDATE notificacao SET lida = ? WHERE id = ? AND usuario_id = ?")
            .params(lida, id, usuarioId)
            .update()
        > 0;
  }

  public void marcarTodas(long usuarioId) {
    banco
        .sql("UPDATE notificacao SET lida = true WHERE usuario_id = ? AND NOT lida")
        .param(usuarioId)
        .update();
  }

  public Set<Aviso.Tipo> desligados(long usuarioId) {
    return banco
        .sql("SELECT desligados FROM central_avisos WHERE usuario_id = ?")
        .param(usuarioId)
        .query((r, n) -> tipos(r))
        .optional()
        .orElse(Set.of());
  }

  public void desligar(long usuarioId, Set<Aviso.Tipo> tipos) {
    banco
        .sql("UPDATE central_avisos SET desligados = ? WHERE usuario_id = ?")
        .params(tipos.stream().map(Enum::name).toArray(String[]::new), usuarioId)
        .update();
  }

  private static List<String> textos(Array a) throws SQLException {
    return List.of((String[]) a.getArray());
  }

  private static Set<Aviso.Tipo> tipos(ResultSet r) throws SQLException {
    Set<Aviso.Tipo> s = java.util.EnumSet.noneOf(Aviso.Tipo.class);
    for (String t : textos(r.getArray("desligados"))) s.add(Aviso.Tipo.valueOf(t));
    return s;
  }
}
