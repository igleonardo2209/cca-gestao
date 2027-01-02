package br.com.cca.gestao.avaliacoes.infra;

import br.com.cca.gestao.avaliacoes.aplicacao.HistoricoDoAluno.LivroTerminado;
import br.com.cca.gestao.avaliacoes.aplicacao.NotasNosRelatorios.ResultadoFinal;
import br.com.cca.gestao.avaliacoes.dominio.Fechamento.Resultado;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.compartilhado.valor.Decimais;
import br.com.cca.gestao.turmas.aplicacao.AprovadosNasTurmas;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Collection;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** O fim de cada livro, por aluno, como estava no dia da confirmação. */
@Repository
public class Resultados implements AprovadosNasTurmas {
  public record Foto(
      long turmaId,
      int ciclo,
      long alunoId,
      int ano,
      String idioma,
      String livro,
      String nivel,
      String professor,
      BigDecimal media,
      long presencas,
      long faltas,
      long justificadas,
      Resultado resultado,
      String por) {}

  public record DoAluno(long turmaId, int ciclo, int ano, Resultado resultado) {}

  private final JdbcClient banco;

  Resultados(JdbcClient banco) {
    this.banco = banco;
  }

  public void gravar(Foto f) {
    banco
        .sql(
            """
            INSERT INTO resultado (turma_id, ciclo, aluno_id, ano, idioma, livro, nivel, professor,
              media, presencas, faltas, justificadas, resultado, por)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """)
        .params(
            f.turmaId,
            f.ciclo,
            f.alunoId,
            f.ano,
            f.idioma,
            f.livro,
            f.nivel,
            f.professor,
            f.media,
            f.presencas,
            f.faltas,
            f.justificadas,
            f.resultado.name(),
            f.por)
        .update();
  }

  /** O livro foi reaberto: devolve os resultados que valiam e os apaga. */
  public Map<Long, Resultado> retirar(long turmaId, int ciclo) {
    Map<Long, Resultado> m = new HashMap<>();
    banco
        .sql("DELETE FROM resultado WHERE turma_id = ? AND ciclo = ? RETURNING aluno_id, resultado")
        .params(turmaId, ciclo)
        .query(r -> {
          m.put(r.getLong("aluno_id"), Resultado.valueOf(r.getString("resultado")));
        });
    return m;
  }

  /** Tudo o que o aluno terminou, do mais antigo ao mais novo. */
  public List<LivroTerminado> terminados(long alunoId) {
    return banco
        .sql("SELECT * FROM resultado WHERE aluno_id = ? ORDER BY em, livro")
        .param(alunoId)
        .query((r, n) ->
            new LivroTerminado(
                r.getLong("turma_id"),
                r.getInt("ciclo"),
                r.getInt("ano"),
                r.getString("idioma"),
                r.getString("livro"),
                r.getString("nivel"),
                Decimais.limpo(r.getBigDecimal("media")),
                r.getLong("presencas"),
                r.getLong("faltas"),
                r.getString("resultado"),
                r.getTimestamp("em").toInstant().atZone(Datas.ZONA).toLocalDate()))
        .list();
  }

  /** Todos os confirmados, na ordem em que foram. */
  public List<ResultadoFinal> todos() {
    return banco
        .sql("SELECT * FROM resultado ORDER BY em, turma_id, aluno_id")
        .query((r, n) ->
            new ResultadoFinal(
                r.getLong("turma_id"),
                r.getInt("ciclo"),
                r.getLong("aluno_id"),
                r.getInt("ano"),
                r.getString("idioma"),
                r.getString("livro"),
                r.getString("professor"),
                Decimais.limpo(r.getBigDecimal("media")),
                r.getLong("presencas"),
                r.getLong("faltas"),
                r.getString("resultado")))
        .list();
  }

  /** Quantos em cada resultado, dos confirmados a partir do dia. */
  public Map<Resultado, Long> contar(Collection<Long> turmas, LocalDate desde) {
    Map<Resultado, Long> m = new EnumMap<>(Resultado.class);
    if (turmas.isEmpty()) return m;
    banco
        .sql(
            """
            SELECT resultado, count(*) AS n FROM resultado
            WHERE turma_id IN (:turmas) AND em >= :desde GROUP BY resultado
            """)
        .param("turmas", turmas)
        .param("desde", desde.atStartOfDay(Datas.ZONA).toOffsetDateTime())
        .query(r -> {
          m.put(Resultado.valueOf(r.getString("resultado")), r.getLong("n"));
        });
    return m;
  }

  @Override
  public Map<Long, Set<Integer>> livrosComAprovados(Collection<Long> turmas) {
    Map<Long, Set<Integer>> m = new HashMap<>();
    if (turmas.isEmpty()) return m;
    banco
        .sql(
            """
            SELECT DISTINCT turma_id, ciclo FROM resultado
            WHERE turma_id IN (:turmas) AND resultado = 'APROVADO'
            """)
        .param("turmas", turmas)
        .query(r -> {
          m.computeIfAbsent(r.getLong("turma_id"), x -> new HashSet<>()).add(r.getInt("ciclo"));
        });
    return m;
  }

  public List<DoAluno> de(long alunoId) {
    return banco
        .sql("SELECT turma_id, ciclo, ano, resultado FROM resultado WHERE aluno_id = ?")
        .param(alunoId)
        .query(DoAluno.class)
        .list();
  }
}
