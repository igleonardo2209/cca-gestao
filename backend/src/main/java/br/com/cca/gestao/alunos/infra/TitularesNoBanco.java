package br.com.cca.gestao.alunos.infra;

import br.com.cca.gestao.alunos.aplicacao.TitularesDosAlunos.Basico;
import br.com.cca.gestao.alunos.aplicacao.TitularesDosAlunos.Parado;
import br.com.cca.gestao.compartilhado.privacidade.Titular;
import java.time.LocalDate;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class TitularesNoBanco {
  // Só quem não estuda mais; o responsável, quando nenhum aluno dele estuda.
  private static final String TITULARES =
      """
      SELECT * FROM (
        SELECT 'alunos' AS tipo, id, nome, codigo, situacao <> 'ATIVO' AS livre, anonimizado FROM aluno
        UNION ALL
        SELECT 'responsaveis', r.id, r.nome, '', NOT EXISTS (
          SELECT 1 FROM aluno_responsavel v JOIN aluno a ON a.id = v.aluno_id
          WHERE v.responsavel_id = r.id AND a.situacao = 'ATIVO'), r.anonimizado
        FROM responsavel r) t
      """;

  private final JdbcClient banco;

  TitularesNoBanco(JdbcClient banco) {
    this.banco = banco;
  }

  public List<Titular> todos() {
    return ler(banco.sql(TITULARES + "ORDER BY tipo, id"));
  }

  public List<Titular> achar(Titular.Tipo tipo, long id) {
    return ler(banco.sql(TITULARES + "WHERE tipo = ? AND id = ?").params(tipo.name(), id));
  }

  private static List<Titular> ler(JdbcClient.StatementSpec consulta) {
    return consulta
        .query((r, n) -> {
          boolean anonimizado = r.getBoolean("anonimizado");
          return new Titular(
              Titular.Tipo.valueOf(r.getString("tipo")),
              r.getLong("id"),
              r.getString("nome"),
              r.getString("codigo"),
              !anonimizado && r.getBoolean("livre"),
              anonimizado);
        })
        .list();
  }

  public List<Parado> paradosAntesDe(LocalDate limite) {
    return banco
        .sql(
            """
            SELECT * FROM (
              SELECT a.id, a.codigo, a.nome, coalesce((
                SELECT max((m.em AT TIME ZONE 'America/Sao_Paulo')::date) FROM movimento m
                WHERE m.ficha = 'ALUNO' AND m.ficha_id = a.id), a.entrada) AS desde
              FROM aluno a WHERE a.situacao <> 'ATIVO' AND NOT a.anonimizado) t
            WHERE desde < ? ORDER BY id
            """)
        .param(limite)
        .query(Parado.class)
        .list();
  }

  public List<Basico> comFotoSemAutorizacao() {
    return banco
        .sql(
            """
            SELECT a.id, a.codigo, a.nome FROM aluno a
            JOIN foto f ON f.dono_tipo = 'ALUNO' AND f.dono_id = a.id
            WHERE NOT EXISTS (SELECT 1 FROM autorizacao_imagem i
              WHERE i.aluno_id = a.id AND i.revogada_em IS NULL)
            ORDER BY a.id
            """)
        .query(Basico.class)
        .list();
  }

  /** Anotações da equipe e autorizações de imagem. */
  public void apagarDoAluno(long id) {
    banco.sql("DELETE FROM anotacao WHERE aluno_id = ?").param(id).update();
    banco.sql("DELETE FROM autorizacao_imagem WHERE aluno_id = ?").param(id).update();
  }
}
