package br.com.cca.gestao.avaliacoes.infra;

import br.com.cca.gestao.compartilhado.privacidade.Anonimizacao;
import br.com.cca.gestao.compartilhado.privacidade.DadosPessoais;
import br.com.cca.gestao.compartilhado.privacidade.Secao;
import br.com.cca.gestao.compartilhado.privacidade.Secoes;
import br.com.cca.gestao.compartilhado.privacidade.Titular;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** Notas, observações do boletim e resultados do aluno. */
@Component
class NotasDoTitular implements DadosPessoais {
  private final Secoes secoes;
  private final JdbcClient banco;

  NotasDoTitular(Secoes secoes, JdbcClient banco) {
    this.secoes = secoes;
    this.banco = banco;
  }

  @Override
  public List<Secao> exportar(Titular.Tipo tipo, long id) {
    if (tipo != Titular.Tipo.alunos) return List.of();
    return List.of(
        secoes.ler(
            "notas",
            "data prova avaliacaoId nota",
            """
            SELECT n.data, v.prova, v.nome, n.valor FROM nota n
            JOIN avaliacao_turma v ON v.id = n.avaliacao_id
            WHERE n.aluno_id = :id ORDER BY n.data, v.id, n.tentativa
            """,
            id),
        secoes.ler(
            "observacoes",
            "data texto",
            """
            SELECT (em AT TIME ZONE 'America/Sao_Paulo')::date, texto FROM observacao_boletim
            WHERE aluno_id = :id ORDER BY id
            """,
            id),
        secoes.ler(
            "resultados",
            "ano livro media resultado",
            """
            SELECT ano, livro, media, resultado FROM resultado
            WHERE aluno_id = :id ORDER BY ano, turma_id, ciclo
            """,
            id));
  }

  /** O fechamento guarda o nome de quem já tinha seguido outro caminho. */
  @Override
  public void apagar(Anonimizacao a) {
    if (a.alunoId() == null) return;
    banco
        .sql(
            """
            DELETE FROM observacao_boletim WHERE aluno_id = :id
            """)
        .param("id", a.alunoId())
        .update();
    banco
        .sql(
            """
            UPDATE fechamento SET conferir = (
              SELECT jsonb_agg(CASE WHEN c #>> '{}' IN (:nomes) THEN to_jsonb(:anonimo::text) ELSE c END
                ORDER BY n)
              FROM jsonb_array_elements(conferir) WITH ORDINALITY AS x (c, n))
            WHERE conferir <> '[]' AND turma_id IN (SELECT turma_id FROM vinculo WHERE aluno_id = :id)
            """)
        .param("id", a.alunoId())
        .param("nomes", a.nomes())
        .param("anonimo", Anonimizacao.ANONIMO)
        .update();
  }
}
