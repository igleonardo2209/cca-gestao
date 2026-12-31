package br.com.cca.gestao.frequencia.infra;

import java.time.Instant;
import java.time.LocalDate;
import java.util.Collection;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Somas feitas no banco: um ano da escola tem dezenas de milhares de presenças. */
@Repository
public class Contagens {
  public record Conta(long presencas, long faltas, long justificadas) {
    public static final Conta ZERO = new Conta(0, 0, 0);
  }

  public record NoIdioma(long alunoId, long idiomaId) {}

  public record DaTurma(long aulas, Conta conta) {}

  public record FaltaJustificada(
      long alunoId, long turmaId, int ciclo, LocalDate data, String conteudo) {}

  // A falta reposta vale presença; a chamada guardada não muda (D66).
  private static final String CONTA =
      """
      count(*) FILTER (WHERE p.situacao = 'PRESENTE' OR r.id IS NOT NULL) AS presencas,
      count(*) FILTER (WHERE p.situacao = 'AUSENTE' AND r.id IS NULL) AS faltas,
      count(*) FILTER (WHERE p.situacao = 'JUSTIFICADO' AND r.id IS NULL) AS justificadas
      FROM aula a
      JOIN turma t ON t.id = a.turma_id
      JOIN presenca p ON p.aula_id = a.id
      LEFT JOIN reposicao r ON r.turma_id = a.turma_id AND r.data_falta = a.data
        AND r.aluno_id = p.aluno_id AND r.situacao = 'FEITA'
      """;

  private final JdbcClient banco;

  Contagens(JdbcClient banco) {
    this.banco = banco;
  }

  /**
   * A frequência é do aluno no idioma: quem troca de turma leva a sua.
   *
   * @param alunos {@code null} para a escola toda
   */
  public Map<NoIdioma, Conta> porAluno(LocalDate de, LocalDate ate, Collection<Long> alunos) {
    Map<NoIdioma, Conta> m = new HashMap<>();
    if (alunos != null && alunos.isEmpty()) return m;
    banco
        .sql(
            "SELECT p.aluno_id, t.idioma_id, "
                + CONTA
                + "WHERE a.data BETWEEN :de AND :ate"
                + (alunos == null ? "" : " AND p.aluno_id IN (:alunos)")
                + " GROUP BY p.aluno_id, t.idioma_id")
        .param("de", de)
        .param("ate", ate)
        .param("alunos", alunos)
        .query(r -> {
          m.put(new NoIdioma(r.getLong("aluno_id"), r.getLong("idioma_id")), conta(r));
        });
    return m;
  }

  /** De um aluno só, por idioma, na ordem dos idiomas da escola. */
  public Map<String, Conta> doAluno(long alunoId, LocalDate de, LocalDate ate) {
    Map<String, Conta> m = new LinkedHashMap<>();
    banco
        .sql(
            "SELECT i.nome, "
                + CONTA
                + "JOIN idioma i ON i.id = t.idioma_id WHERE p.aluno_id = ? AND a.data BETWEEN ?"
                + " AND ? GROUP BY i.nome, i.ordem ORDER BY i.ordem")
        .params(alunoId, de, ate)
        .query(r -> {
          m.put(r.getString("nome"), conta(r));
        });
    return m;
  }

  public Map<Long, DaTurma> porTurma(LocalDate de, LocalDate ate) {
    Map<Long, DaTurma> m = new HashMap<>();
    banco
        .sql(
            "SELECT a.turma_id, count(DISTINCT a.id) AS aulas, "
                + CONTA
                + "WHERE a.data BETWEEN ? AND ? GROUP BY a.turma_id")
        .params(de, ate)
        .query(r -> {
          m.put(r.getLong("turma_id"), new DaTurma(r.getLong("aulas"), conta(r)));
        });
    return m;
  }

  public record NoLivro(long turmaId, int ciclo, long alunoId) {}

  /** Presenças em cada livro das turmas, por aluno. */
  public Map<NoLivro, Conta> porLivro(Collection<Long> turmas) {
    Map<NoLivro, Conta> m = new HashMap<>();
    if (turmas.isEmpty()) return m;
    banco
        .sql(
            "SELECT a.turma_id, a.ciclo, p.aluno_id, "
                + CONTA
                + "WHERE a.turma_id IN (:turmas) GROUP BY a.turma_id, a.ciclo, p.aluno_id")
        .param("turmas", turmas)
        .query(r -> {
          m.put(
              new NoLivro(r.getLong("turma_id"), r.getInt("ciclo"), r.getLong("aluno_id")),
              conta(r));
        });
    return m;
  }

  /**
   * Tarefas de casa conferidas de um aluno em uma unidade.
   *
   * @param unidade {@code null} quando a tarefa não conta em nota
   */
  public record Entregas(
      long turmaId,
      int ciclo,
      long alunoId,
      Integer unidade,
      long feitas,
      long parte,
      long naoFeitas) {}

  public List<Entregas> entregas(Collection<Long> turmas) {
    if (turmas.isEmpty()) return List.of();
    return banco
        .sql(
            """
            SELECT a.turma_id, a.ciclo, e.aluno_id, a.tarefa_unidade AS unidade,
              count(*) FILTER (WHERE e.situacao = 'FEZ') AS feitas,
              count(*) FILTER (WHERE e.situacao = 'PARTE') AS parte,
              count(*) FILTER (WHERE e.situacao = 'NAO_FEZ') AS nao_feitas
            FROM entrega e JOIN aula a ON a.id = e.aula_id
            WHERE a.turma_id IN (:turmas) AND (a.tarefa <> '' OR a.tarefa_paginas IS NOT NULL)
            GROUP BY a.turma_id, a.ciclo, e.aluno_id, a.tarefa_unidade
            """)
        .param("turmas", turmas)
        .query(Entregas.class)
        .list();
  }

  public Map<Long, Conta> porAula(long turmaId) {
    Map<Long, Conta> m = new HashMap<>();
    banco
        .sql("SELECT a.id, " + CONTA + "WHERE a.turma_id = ? GROUP BY a.id")
        .param(turmaId)
        .query(r -> {
          m.put(r.getLong("id"), conta(r));
        });
    return m;
  }

  public record DaAula(
      long turmaId, int ciclo, LocalDate data, long presencas, long faltas, long justificadas) {}

  /** Cada aula do período, da mais antiga para a mais nova. */
  public List<DaAula> aulas(LocalDate de, LocalDate ate) {
    return banco
        .sql(
            "SELECT a.turma_id, a.ciclo, a.data, "
                + CONTA.replace("JOIN presenca", "LEFT JOIN presenca")
                + "WHERE a.data BETWEEN ? AND ? GROUP BY a.id ORDER BY a.data, a.id")
        .params(de, ate)
        .query(DaAula.class)
        .list();
  }

  /**
   * @param situacao AUSENTE, JUSTIFICADO ou REPOSTA
   */
  public record Falta(
      long turmaId,
      int ciclo,
      LocalDate data,
      long alunoId,
      String situacao,
      String justificativa) {}

  /** Cada falta do período, da mais nova para a mais antiga. */
  public List<Falta> faltas(LocalDate de, LocalDate ate) {
    return banco
        .sql(
            """
            SELECT a.turma_id, a.ciclo, a.data, p.aluno_id, p.justificativa,
              CASE WHEN EXISTS (
                SELECT 1 FROM reposicao r WHERE r.turma_id = a.turma_id AND r.data_falta = a.data
                  AND r.aluno_id = p.aluno_id AND r.situacao = 'FEITA')
              THEN 'REPOSTA' ELSE p.situacao END AS situacao
            FROM presenca p JOIN aula a ON a.id = p.aula_id
            WHERE p.situacao <> 'PRESENTE' AND a.data BETWEEN ? AND ?
            ORDER BY a.data DESC, a.id, p.aluno_id
            """)
        .params(de, ate)
        .query(Falta.class)
        .list();
  }

  public record Registrada(long turmaId, LocalDate data, Instant em, String por) {}

  /** As chamadas salvas por último. */
  public List<Registrada> ultimas(Collection<Long> turmas, int quantas) {
    if (turmas.isEmpty()) return List.of();
    return banco
        .sql(
            "SELECT turma_id, data, em, por FROM aula WHERE turma_id IN (:turmas)"
                + " ORDER BY em DESC, id DESC LIMIT :quantas")
        .param("turmas", turmas)
        .param("quantas", quantas)
        .query((r, n) ->
            new Registrada(
                r.getLong("turma_id"),
                r.getObject("data", LocalDate.class),
                r.getTimestamp("em").toInstant(),
                r.getString("por")))
        .list();
  }

  /** Justificadas sem reposição marcada nem feita, da mais nova para a mais antiga. */
  public List<FaltaJustificada> aRepor(Collection<Long> turmas) {
    if (turmas.isEmpty()) return List.of();
    return banco
        .sql(
            """
            SELECT p.aluno_id, a.turma_id, a.ciclo, a.data, a.conteudo
            FROM presenca p JOIN aula a ON a.id = p.aula_id
            WHERE p.situacao = 'JUSTIFICADO' AND a.turma_id IN (:turmas) AND NOT EXISTS (
              SELECT 1 FROM reposicao r WHERE r.turma_id = a.turma_id AND r.data_falta = a.data
                AND r.aluno_id = p.aluno_id AND r.situacao <> 'FALTOU')
            ORDER BY a.data DESC
            """)
        .param("turmas", turmas)
        .query(FaltaJustificada.class)
        .list();
  }

  /** O que foi ensinado nas aulas perdidas, por reposição. */
  public Map<Long, String> conteudoPerdido() {
    Map<Long, String> m = new HashMap<>();
    banco
        .sql(
            """
            SELECT r.id, a.conteudo FROM reposicao r
            JOIN aula a ON a.turma_id = r.turma_id AND a.data = r.data_falta
            """)
        .query(r -> {
          m.put(r.getLong("id"), r.getString("conteudo"));
        });
    return m;
  }

  private static Conta conta(java.sql.ResultSet r) throws java.sql.SQLException {
    return new Conta(r.getLong("presencas"), r.getLong("faltas"), r.getLong("justificadas"));
  }
}
