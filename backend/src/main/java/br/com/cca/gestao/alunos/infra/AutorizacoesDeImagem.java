package br.com.cca.gestao.alunos.infra;

import java.time.Instant;
import java.time.LocalDate;
import java.util.Collection;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class AutorizacoesDeImagem {
  /**
   * @param por quem autorizou: o responsável ou o próprio aluno
   * @param revogadaEm {@code null} enquanto vale
   */
  public record Autorizacao(
      long id,
      long alunoId,
      String por,
      LocalDate data,
      String registradoPor,
      Instant revogadaEm) {}

  private final JdbcClient banco;

  AutorizacoesDeImagem(JdbcClient banco) {
    this.banco = banco;
  }

  /** A última de cada aluno, valendo ou retirada. */
  public Map<Long, Autorizacao> ultimas(Collection<Long> alunos) {
    if (alunos.isEmpty()) return Map.of();
    return banco
        .sql(
            """
            SELECT DISTINCT ON (i.aluno_id) i.id, i.aluno_id, coalesce(r.nome, a.nome) AS por,
              i.data, i.registrado_por, i.revogada_em
            FROM autorizacao_imagem i JOIN aluno a ON a.id = i.aluno_id
            LEFT JOIN responsavel r ON r.id = i.responsavel_id
            WHERE i.aluno_id IN (:alunos) ORDER BY i.aluno_id, i.id DESC
            """)
        .param("alunos", alunos)
        .query((r, n) -> {
          var fim = r.getTimestamp("revogada_em");
          return new Autorizacao(
              r.getLong("id"),
              r.getLong("aluno_id"),
              r.getString("por"),
              r.getObject("data", LocalDate.class),
              r.getString("registrado_por"),
              fim == null ? null : fim.toInstant());
        })
        .list()
        .stream()
        .collect(Collectors.toMap(Autorizacao::alunoId, x -> x));
  }

  public long registrar(long alunoId, Long responsavelId, LocalDate data, String por) {
    return banco
        .sql(
            """
            INSERT INTO autorizacao_imagem (aluno_id, responsavel_id, data, registrado_por)
            VALUES (?, ?, ?, ?) RETURNING id
            """)
        .params(alunoId, responsavelId, data, por)
        .query(Long.class)
        .single();
  }

  public void retirar(long id, String por) {
    banco
        .sql("UPDATE autorizacao_imagem SET revogada_por = ?, revogada_em = now() WHERE id = ?")
        .params(por, id)
        .update();
  }
}
