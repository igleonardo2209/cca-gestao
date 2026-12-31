package br.com.cca.gestao.avaliacoes.infra;

import br.com.cca.gestao.avaliacoes.dominio.Fechamento.Resultado;
import java.math.BigDecimal;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** O fim de cada livro, por aluno, como estava no dia da confirmação. */
@Repository
public class Resultados {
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

  public List<DoAluno> de(long alunoId) {
    return banco
        .sql("SELECT turma_id, ciclo, ano, resultado FROM resultado WHERE aluno_id = ?")
        .param(alunoId)
        .query(DoAluno.class)
        .list();
  }
}
