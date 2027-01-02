package br.com.cca.gestao.backups.infra;

import br.com.cca.gestao.backups.aplicacao.Restauracoes.Restauracao;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class RestauracoesNoBanco {
  private final JdbcClient banco;

  RestauracoesNoBanco(JdbcClient banco) {
    this.banco = banco;
  }

  public List<Restauracao> todas() {
    return banco
        .sql(
            """
            SELECT r.id, r.backup_id, b.inicio AS backup_em, r.motivo, r.situacao, r.em, r.por
            FROM restauracao r JOIN backup b ON b.id = r.backup_id ORDER BY r.id DESC
            """)
        .query((r, n) ->
            new Restauracao(
                r.getLong("id"),
                r.getLong("backup_id"),
                r.getTimestamp("backup_em").toInstant(),
                r.getString("motivo"),
                r.getString("situacao"),
                r.getTimestamp("em").toInstant(),
                r.getString("por")))
        .list();
  }

  /** Vazio também para a que já saiu da pasta. */
  public Optional<String> situacaoDoBackup(long id) {
    return banco
        .sql("SELECT situacao FROM backup WHERE id = ? AND apagado_em IS NULL")
        .param(id)
        .query(String.class)
        .optional();
  }

  public boolean aberta() {
    return existe("situacao = 'SOLICITADA'");
  }

  public boolean existe(long id) {
    return existe("id = " + id);
  }

  private boolean existe(String quando) {
    return banco
        .sql("SELECT EXISTS (SELECT 1 FROM restauracao WHERE " + quando + ")")
        .query(Boolean.class)
        .single();
  }

  public long criar(long backup, String motivo, String por) {
    return banco
        .sql(
            """
            INSERT INTO restauracao (backup_id, motivo, situacao, por)
            VALUES (?, ?, 'SOLICITADA', ?) RETURNING id
            """)
        .params(backup, motivo, por)
        .query(Long.class)
        .single();
  }

  public boolean cancelar(long id) {
    return banco
            .sql(
                "UPDATE restauracao SET situacao = 'CANCELADA'"
                    + " WHERE id = ? AND situacao = 'SOLICITADA'")
            .param(id)
            .update()
        > 0;
  }
}
