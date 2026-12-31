package br.com.cca.gestao.avaliacoes.infra;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Notas em linhas simples: uma tela da escola toda lê dezenas de milhares. */
@Repository
public class Notas {
  /**
   * @param tentativa 0 é a original; as outras, recuperações
   */
  public record Nota(
      long avaliacaoId, long alunoId, int tentativa, BigDecimal valor, LocalDate data) {}

  public record Divisao(
      long turmaId, int ciclo, String prova, String criterio, BigDecimal pontos) {}

  public record Alteracao(
      long avaliacaoId,
      String prova,
      String avaliacao,
      int tentativa,
      BigDecimal de,
      BigDecimal para,
      String por,
      Instant em) {}

  private final JdbcClient banco;

  Notas(JdbcClient banco) {
    this.banco = banco;
  }

  /** Na ordem das tentativas. */
  public List<Nota> das(Collection<Long> turmas) {
    if (turmas.isEmpty()) return List.of();
    return banco
        .sql(
            """
            SELECT n.* FROM nota n JOIN avaliacao_turma a ON a.id = n.avaliacao_id
            WHERE a.turma_id IN (:turmas) ORDER BY n.avaliacao_id, n.aluno_id, n.tentativa
            """)
        .param("turmas", turmas)
        .query(Nota.class)
        .list();
  }

  public void gravar(Nota n) {
    banco
        .sql(
            """
            INSERT INTO nota (avaliacao_id, aluno_id, tentativa, valor, data) VALUES (?, ?, ?, ?, ?)
            ON CONFLICT (avaliacao_id, aluno_id, tentativa) DO UPDATE SET valor = excluded.valor
            """)
        .params(n.avaliacaoId, n.alunoId, n.tentativa, n.valor, n.data)
        .update();
  }

  public void apagar(long avaliacaoId, long alunoId, int tentativa) {
    banco
        .sql("DELETE FROM nota WHERE avaliacao_id = ? AND aluno_id = ? AND tentativa = ?")
        .params(avaliacaoId, alunoId, tentativa)
        .update();
  }

  public void alterada(
      long avaliacaoId, long alunoId, int tentativa, BigDecimal de, BigDecimal para, String por) {
    banco
        .sql(
            """
            INSERT INTO alteracao_nota (avaliacao_id, aluno_id, tentativa, de, para, por)
            VALUES (?, ?, ?, ?, ?, ?)
            """)
        .params(avaliacaoId, alunoId, tentativa, de, para, por)
        .update();
  }

  /** A mais nova primeiro. */
  public List<Alteracao> alteracoes(long alunoId) {
    return banco
        .sql(
            """
            SELECT x.avaliacao_id, a.prova, a.nome AS avaliacao, x.tentativa, x.de, x.para, x.por,
              x.em
            FROM alteracao_nota x JOIN avaliacao_turma a ON a.id = x.avaliacao_id
            WHERE x.aluno_id = ? ORDER BY x.id DESC
            """)
        .param(alunoId)
        .query((r, i) ->
            new Alteracao(
                r.getLong("avaliacao_id"),
                r.getString("prova"),
                r.getString("avaliacao"),
                r.getInt("tentativa"),
                r.getBigDecimal("de"),
                r.getBigDecimal("para"),
                r.getString("por"),
                r.getTimestamp("em").toInstant()))
        .list();
  }

  public List<Divisao> divisoes(Collection<Long> turmas) {
    if (turmas.isEmpty()) return List.of();
    return banco
        .sql("SELECT * FROM divisao_prova WHERE turma_id IN (:turmas)")
        .param("turmas", turmas)
        .query(Divisao.class)
        .list();
  }

  public void dividir(long turmaId, int ciclo, String prova, Map<String, BigDecimal> pontos) {
    pontos.forEach((criterio, p) ->
        banco
            .sql(
                """
                INSERT INTO divisao_prova (turma_id, ciclo, prova, criterio, pontos)
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT (turma_id, ciclo, prova, criterio) DO UPDATE SET pontos = excluded.pontos
                """)
            .params(turmaId, ciclo, prova, criterio, p)
            .update());
  }

  /** As provas em que a turma já tem nota ou avaliação com data que passou. */
  public List<String> comecadas(long turmaId, int ciclo, LocalDate hoje) {
    return banco
        .sql(
            """
            SELECT DISTINCT a.prova FROM avaliacao_turma a WHERE a.turma_id = ? AND a.ciclo = ?
              AND (a.data <= ? OR EXISTS (SELECT 1 FROM nota n WHERE n.avaliacao_id = a.id))
            """)
        .params(turmaId, ciclo, hoje)
        .query(String.class)
        .list();
  }

  public boolean tem(long alunoId, long turmaId, int ciclo) {
    return banco
        .sql(
            """
            SELECT EXISTS (SELECT 1 FROM nota n JOIN avaliacao_turma a ON a.id = n.avaliacao_id
              WHERE n.aluno_id = ? AND a.turma_id = ? AND a.ciclo = ?)
            """)
        .params(alunoId, turmaId, ciclo)
        .query(Boolean.class)
        .single();
  }
}
