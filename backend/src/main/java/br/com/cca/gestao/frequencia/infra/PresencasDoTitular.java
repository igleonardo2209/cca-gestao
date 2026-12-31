package br.com.cca.gestao.frequencia.infra;

import br.com.cca.gestao.compartilhado.privacidade.Anonimizacao;
import br.com.cca.gestao.compartilhado.privacidade.DadosPessoais;
import br.com.cca.gestao.compartilhado.privacidade.Secao;
import br.com.cca.gestao.compartilhado.privacidade.Secoes;
import br.com.cca.gestao.compartilhado.privacidade.Titular;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** Presenças, reposições e tarefas do aluno. */
@Component
class PresencasDoTitular implements DadosPessoais {
  private final Secoes secoes;
  private final JdbcClient banco;

  PresencasDoTitular(Secoes secoes, JdbcClient banco) {
    this.secoes = secoes;
    this.banco = banco;
  }

  @Override
  public List<Secao> exportar(Titular.Tipo tipo, long id) {
    if (tipo != Titular.Tipo.alunos) return List.of();
    return List.of(
        secoes.ler(
            "presencas",
            "data turmaId situacao justificativa",
            """
            SELECT a.data, t.nome, p.situacao, p.justificativa FROM presenca p
            JOIN aula a ON a.id = p.aula_id JOIN turma t ON t.id = a.turma_id
            WHERE p.aluno_id = :id ORDER BY a.data, a.id
            """,
            id),
        secoes.ler(
            "reposicoes",
            "dataFalta data turmaId situacao feito",
            """
            SELECT r.data_falta, r.data, t.nome, r.situacao, r.feito FROM reposicao r
            JOIN turma t ON t.id = r.turma_id WHERE r.aluno_id = :id ORDER BY r.id
            """,
            id),
        secoes.ler(
            "tarefas",
            "data turmaId situacao",
            """
            SELECT a.data, t.nome, e.situacao FROM entrega e
            JOIN aula a ON a.id = e.aula_id JOIN turma t ON t.id = a.turma_id
            WHERE e.aluno_id = :id ORDER BY a.data, a.id
            """,
            id));
  }

  /** Presenças e reposições feitas ficam, sem o texto, porque contam na frequência da turma. */
  @Override
  public void apagar(Anonimizacao a) {
    if (a.alunoId() == null) return;
    banco
        .sql(
            """
            UPDATE presenca SET justificativa = 'Anonimizado' WHERE aluno_id = :id AND justificativa <> ''
            """)
        .param("id", a.alunoId())
        .update();
    banco
        .sql(
            """
            DELETE FROM reposicao WHERE aluno_id = :id AND situacao <> 'FEITA'
            """)
        .param("id", a.alunoId())
        .update();
    banco
        .sql(
            """
            UPDATE reposicao SET feito = '' WHERE aluno_id = :id
            """)
        .param("id", a.alunoId())
        .update();
    banco
        .sql(
            """
            UPDATE correcao SET mudancas = (
              SELECT jsonb_agg(CASE WHEN (m->>'alunoId')::bigint = :id AND m->>'justificativa' <> ''
                THEN m || '{"justificativa": "Anonimizado"}' ELSE m END ORDER BY n)
              FROM jsonb_array_elements(mudancas) WITH ORDINALITY AS x (m, n))
            WHERE mudancas @> jsonb_build_array(jsonb_build_object('alunoId', :id))
            """)
        .param("id", a.alunoId())
        .update();
  }
}
