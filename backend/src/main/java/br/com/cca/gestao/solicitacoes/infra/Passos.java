package br.com.cca.gestao.solicitacoes.infra;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** A linha do tempo de cada pedido: só cresce. */
@Repository
public class Passos {
  /**
   * @param acao a situação para a qual passou, {@code FINALIZADA} ou {@code MENSAGEM}
   */
  public record Passo(Instant em, String por, String acao, String texto) {
    @Override
    public String toString() {
      return "Passo[" + acao + "]";
    }
  }

  private final JdbcClient banco;

  Passos(JdbcClient banco) {
    this.banco = banco;
  }

  public void anotar(long solicitacaoId, Passo p) {
    banco
        .sql(
            """
            INSERT INTO passo_solicitacao (solicitacao_id, em, por, acao, texto)
            VALUES (?, ?, ?, ?, ?)
            """)
        .params(solicitacaoId, Timestamp.from(p.em), p.por, p.acao, p.texto)
        .update();
  }

  public Map<Long, List<Passo>> de(Collection<Long> solicitacoes) {
    Map<Long, List<Passo>> l = new HashMap<>();
    if (solicitacoes.isEmpty()) return l;
    banco
        .sql(
            """
            SELECT solicitacao_id, em, por, acao, texto FROM passo_solicitacao
            WHERE solicitacao_id = ANY (?) ORDER BY id
            """)
        .param(solicitacoes.toArray(Long[]::new))
        .query(r -> {
          l.computeIfAbsent(r.getLong("solicitacao_id"), x -> new ArrayList<>())
              .add(
                  new Passo(
                      r.getTimestamp("em").toInstant(),
                      r.getString("por"),
                      r.getString("acao"),
                      r.getString("texto")));
        });
    return l;
  }
}
