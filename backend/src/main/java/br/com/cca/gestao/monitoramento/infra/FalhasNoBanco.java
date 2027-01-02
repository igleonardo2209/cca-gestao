package br.com.cca.gestao.monitoramento.infra;

import br.com.cca.gestao.monitoramento.dominio.Causa;
import br.com.cca.gestao.monitoramento.dominio.FalhaRegistrada;
import br.com.cca.gestao.monitoramento.dominio.ResumoDasFalhas.NoMes;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Uma linha por falha diferente, com quantas vezes aconteceu. */
@Repository
public class FalhasNoBanco {
  /** Uma falha nova a cada segundo não enche o banco. */
  private static final int MAXIMO = 1000;

  /**
   * @param chave o que torna duas falhas a mesma
   * @param detalhe para quem for corrigir: tipo e posições no código, nunca a mensagem
   */
  public record Ocorrida(
      String chave,
      Causa causa,
      String onde,
      String detalhe,
      String pedido,
      int vezes,
      Instant primeira,
      Instant ultima) {
    public Ocorrida com(Ocorrida o) {
      return new Ocorrida(
          chave, causa, onde, detalhe, o.pedido, vezes + o.vezes, primeira, o.ultima);
    }
  }

  private static final String ABERTA = "(f.resolvida_em IS NULL OR f.ultima > f.resolvida_em)";
  private static final String TODAS =
      "SELECT f.*, c.nome AS quem, ca.nome AS cuida, "
          + ABERTA
          + """
           AS aberta FROM falha_do_sistema f
          LEFT JOIN usuario u ON u.id = f.resolvida_por
          LEFT JOIN colaborador c ON c.id = u.colaborador_id
          LEFT JOIN usuario ua ON ua.id = f.andamento_por
          LEFT JOIN colaborador ca ON ca.id = ua.colaborador_id
          """;

  private final JdbcClient banco;

  FalhasNoBanco(JdbcClient banco) {
    this.banco = banco;
  }

  /** Devolve se é notícia: uma falha nova, ou uma resolvida que voltou. */
  public boolean somar(Ocorrida o) {
    boolean jaAberta =
        banco
                .sql("SELECT count(*) FROM falha_do_sistema f WHERE f.chave = ? AND " + ABERTA)
                .param(o.chave)
                .query(Integer.class)
                .single()
            > 0;
    int gravadas =
        banco
            .sql(
                """
                INSERT INTO falha_do_sistema AS f
                  (chave, causa, onde, detalhe, pedido, vezes, primeira, ultima)
                SELECT :chave, :causa, :onde, :detalhe, :pedido, :vezes, :primeira, :ultima
                WHERE (SELECT count(*) FROM falha_do_sistema) < :maximo
                  OR EXISTS (SELECT 1 FROM falha_do_sistema WHERE chave = :chave)
                ON CONFLICT (chave) DO UPDATE SET vezes = f.vezes + excluded.vezes,
                  ultima = greatest(f.ultima, excluded.ultima), pedido = excluded.pedido,
                  detalhe = excluded.detalhe
                """)
            .param("chave", o.chave)
            .param("causa", o.causa.name())
            .param("onde", o.onde)
            .param("detalhe", o.detalhe)
            .param("pedido", o.pedido)
            .param("vezes", o.vezes)
            .param("primeira", Timestamp.from(o.primeira))
            .param("ultima", Timestamp.from(o.ultima))
            .param("maximo", MAXIMO)
            .update();
    return gravadas > 0 && !jaAberta;
  }

  public List<FalhaRegistrada> todas() {
    return banco.sql(TODAS + " ORDER BY f.ultima DESC").query(FalhasNoBanco::ler).list();
  }

  public Optional<FalhaRegistrada> uma(long id) {
    return banco.sql(TODAS + " WHERE f.id = ?").param(id).query(FalhasNoBanco::ler).optional();
  }

  /** Só grava se ainda está aberta. */
  public boolean resolver(long id, long usuarioId, String nota) {
    return banco
            .sql(
                """
                UPDATE falha_do_sistema f
                SET resolvida_em = now(), resolvida_por = ?, nota = ?,
                  andamento_em = NULL, andamento_por = NULL WHERE f.id = ? AND
                """
                    + ABERTA)
            .params(usuarioId, nota, id)
            .update()
        > 0;
  }

  /**
   * Só muda se ainda está aberta.
   *
   * @param usuarioId quem começou a cuidar, ou {@code null} para voltar a ser incidente
   */
  public boolean cuidar(long id, Long usuarioId) {
    return banco
            .sql(
                """
                UPDATE falha_do_sistema f SET andamento_por = :quem,
                  andamento_em = CASE WHEN CAST(:quem AS bigint) IS NOT NULL THEN now() END
                WHERE f.id = :id AND
                """
                    + ABERTA)
            .param("quem", usuarioId)
            .param("id", id)
            .update()
        > 0;
  }

  public void contarResolucao() {
    banco.sql("INSERT INTO falha_resolucao DEFAULT VALUES").update();
  }

  /** Os meses pedidos, também os que não tiveram nenhuma. */
  public List<NoMes> resolvidasPorMes(LocalDate primeiro, LocalDate ultimo) {
    return banco
        .sql(
            """
            SELECT m::date AS mes, count(r.id) AS resolvidos
            FROM generate_series(CAST(:de AS timestamp), :ate, interval '1 month') m
            LEFT JOIN falha_resolucao r
              ON date_trunc('month', r.em AT TIME ZONE 'America/Sao_Paulo') = m
            GROUP BY m ORDER BY m
            """)
        .param("de", primeiro)
        .param("ate", ultimo)
        .query(NoMes.class)
        .list();
  }

  public void apagarAntesDe(Instant dia) {
    for (String t : List.of("falha_do_sistema WHERE ultima", "falha_resolucao WHERE em"))
      banco.sql("DELETE FROM " + t + " < ?").param(Timestamp.from(dia)).update();
  }

  private static FalhaRegistrada ler(ResultSet r, int n) throws SQLException {
    Timestamp resolvida = r.getTimestamp("resolvida_em");
    Timestamp cuidando = r.getTimestamp("andamento_em");
    boolean aberta = r.getBoolean("aberta");
    return new FalhaRegistrada(
        r.getLong("id"),
        Causa.valueOf(r.getString("causa")),
        r.getString("onde"),
        r.getString("detalhe"),
        r.getString("pedido"),
        r.getInt("vezes"),
        r.getTimestamp("primeira").toInstant(),
        r.getTimestamp("ultima").toInstant(),
        aberta,
        aberta && resolvida != null,
        !aberta || cuidando == null
            ? null
            : new FalhaRegistrada.Andamento(r.getString("cuida"), cuidando.toInstant()),
        resolvida == null
            ? null
            : new FalhaRegistrada.Resolvida(
                r.getString("quem"), resolvida.toInstant(), r.getString("nota")));
  }
}
