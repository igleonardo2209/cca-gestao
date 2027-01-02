package br.com.cca.gestao.backups.infra;

import br.com.cca.gestao.backups.aplicacao.Backups.Backup;
import br.com.cca.gestao.backups.aplicacao.Backups.Tipo;
import br.com.cca.gestao.backups.infra.Cofre.Copia;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class BackupsNoBanco {
  private final JdbcClient banco;

  BackupsNoBanco(JdbcClient banco) {
    this.banco = banco;
  }

  public long concluido(
      Tipo tipo, Instant inicio, String nome, Copia c, long arquivos, int ausentes) {
    return banco
        .sql(
            """
            INSERT INTO backup (tipo, inicio, fim, situacao, nome, hash, tamanho_banco,
              tamanho_arquivos, ausentes)
            VALUES (?, ?, now(), 'CONCLUIDO', ?, ?, ?, ?, ?) RETURNING id
            """)
        .params(
            tipo.name(), Timestamp.from(inicio), nome, c.hash(), c.tamanho(), arquivos, ausentes)
        .query(Long.class)
        .single();
  }

  public long falhou(Tipo tipo, Instant inicio) {
    return banco
        .sql(
            """
            INSERT INTO backup (tipo, inicio, fim, situacao, tamanho_banco, tamanho_arquivos,
              ausentes)
            VALUES (?, ?, now(), 'FALHOU', 0, 0, 0) RETURNING id
            """)
        .params(tipo.name(), Timestamp.from(inicio))
        .query(Long.class)
        .single();
  }

  /** Os que ainda estão na pasta e as falhas, do mais novo para o mais antigo. */
  public List<Backup> todos() {
    return banco
        .sql(
            """
            SELECT id, tipo, inicio, fim, situacao, tamanho_banco, tamanho_arquivos, hash, testado_em
            FROM backup WHERE apagado_em IS NULL ORDER BY id DESC
            """)
        .query((r, n) -> {
          Timestamp teste = r.getTimestamp("testado_em");
          return new Backup(
              r.getLong("id"),
              Tipo.valueOf(r.getString("tipo")),
              r.getTimestamp("inicio").toInstant(),
              r.getTimestamp("fim").toInstant(),
              r.getString("situacao"),
              r.getLong("tamanho_banco"),
              r.getLong("tamanho_arquivos"),
              r.getString("hash"),
              teste == null ? null : teste.toInstant());
        })
        .list();
  }

  public record NaPasta(long id, String nome) {}

  public Optional<NaPasta> ultimoNaPasta() {
    return banco
        .sql(
            """
            SELECT id, nome FROM backup WHERE situacao = 'CONCLUIDO' AND apagado_em IS NULL
            ORDER BY id DESC LIMIT 1
            """)
        .query(NaPasta.class)
        .optional();
  }

  public void testado(long id) {
    banco.sql("UPDATE backup SET testado_em = now() WHERE id = ?").param(id).update();
  }

  /**
   * @param feito já houve uma cópia automática boa neste dia
   */
  public record Dia(boolean feito, int falhas, Instant ultimaFalha) {}

  public Dia daRotina(Instant desde) {
    return banco
        .sql(
            """
            SELECT coalesce(bool_or(situacao = 'CONCLUIDO'), false) AS feito,
              count(*) FILTER (WHERE situacao = 'FALHOU') AS falhas,
              max(fim) FILTER (WHERE situacao = 'FALHOU') AS ultima
            FROM backup WHERE tipo <> 'MANUAL' AND inicio >= ?
            """)
        .param(Timestamp.from(desde))
        .query((r, n) -> {
          Timestamp u = r.getTimestamp("ultima");
          return new Dia(
              r.getBoolean("feito"), r.getInt("falhas"), u == null ? null : u.toInstant());
        })
        .single();
  }

  public Optional<Instant> ultimoTeste() {
    return banco
        .sql("SELECT testado_em FROM backup WHERE testado_em IS NOT NULL ORDER BY 1 DESC LIMIT 1")
        .query((r, n) -> r.getTimestamp(1).toInstant())
        .optional();
  }

  public List<String> comRestauracaoPedida() {
    return banco
        .sql(
            """
            SELECT b.nome FROM backup b JOIN restauracao r ON r.backup_id = b.id
            WHERE r.situacao = 'SOLICITADA'
            """)
        .query(String.class)
        .list();
  }

  public void apagado(String nome) {
    banco.sql("UPDATE backup SET apagado_em = now() WHERE nome = ?").param(nome).update();
  }

  /** Saem da lista junto com as cópias do mesmo tempo. */
  public void esquecerFalhas(Instant antes) {
    banco
        .sql(
            """
            UPDATE backup SET apagado_em = now()
            WHERE situacao = 'FALHOU' AND apagado_em IS NULL AND fim < ?
            """)
        .param(Timestamp.from(antes))
        .update();
  }
}
