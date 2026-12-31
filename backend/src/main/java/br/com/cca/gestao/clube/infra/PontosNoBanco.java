package br.com.cca.gestao.clube.infra;

import br.com.cca.gestao.champions.aplicacao.PontosAutomaticos.Ponto;
import br.com.cca.gestao.champions.aplicacao.ValoresDosPontos.Origem;
import java.sql.Array;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Uma linha por encontro e turma, para não trazer cada presença. */
@Repository
public class PontosNoBanco {
  private final JdbcClient banco;

  PontosNoBanco(JdbcClient banco) {
    this.banco = banco;
  }

  public List<Ponto> todos() {
    List<Ponto> l = new ArrayList<>();
    banco
        .sql(
            """
            SELECT e.id, e.data, e.tema, p.turma_id, e.pontos_presenca, e.pontos_vencedor,
              array_agg(p.aluno_id ORDER BY p.id) AS foram,
              array_agg(p.aluno_id ORDER BY p.id) FILTER (WHERE p.venceu) AS venceram
            FROM encontro e JOIN presenca_no_clube p ON p.encontro_id = e.id
            WHERE e.pontos_presenca IS NOT NULL
            GROUP BY e.id, p.turma_id ORDER BY e.data, e.inicio, e.id, p.turma_id
            """)
        .query((ResultSet r) -> {
          l.add(ponto(r, Origem.PRESENCA, "foram", "pontos_presenca"));
          if (r.getArray("venceram") != null)
            l.add(ponto(r, Origem.VENCEDOR, "venceram", "pontos_vencedor"));
        });
    return l;
  }

  private static Ponto ponto(ResultSet r, Origem origem, String quem, String cada)
      throws SQLException {
    Array alunos = r.getArray(quem);
    return new Ponto(
        origem,
        r.getLong("id"),
        r.getObject("data", LocalDate.class),
        r.getString("tema"),
        r.getLong("turma_id"),
        List.of((Long[]) alunos.getArray()),
        r.getInt(cada));
  }
}
