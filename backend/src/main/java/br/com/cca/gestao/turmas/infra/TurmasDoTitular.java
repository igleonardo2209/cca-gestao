package br.com.cca.gestao.turmas.infra;

import br.com.cca.gestao.compartilhado.historico.Movimentos;
import br.com.cca.gestao.compartilhado.privacidade.Anonimizacao;
import br.com.cca.gestao.compartilhado.privacidade.DadosPessoais;
import br.com.cca.gestao.compartilhado.privacidade.Secao;
import br.com.cca.gestao.compartilhado.privacidade.Secoes;
import br.com.cca.gestao.compartilhado.privacidade.Titular;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** Por onde o aluno passou. */
@Component
class TurmasDoTitular implements DadosPessoais {
  private final Secoes secoes;
  private final JdbcClient banco;
  private final Movimentos movimentos;

  TurmasDoTitular(Secoes secoes, JdbcClient banco, Movimentos movimentos) {
    this.secoes = secoes;
    this.banco = banco;
    this.movimentos = movimentos;
  }

  @Override
  public List<Secao> exportar(Titular.Tipo tipo, long id) {
    if (tipo != Titular.Tipo.alunos) return List.of();
    return List.of(
        secoes.ler(
            "turmas",
            "turmaId livro inicio fim",
            """
            SELECT t.nome, l.nome, greatest(v.inicio, c.inicio), least(v.fim, c.fim) FROM vinculo v
            JOIN turma t ON t.id = v.turma_id JOIN vinculo_ciclo x ON x.vinculo_id = v.id
            JOIN turma_ciclo c ON c.turma_id = v.turma_id AND c.ciclo = x.ciclo
            JOIN livro l ON l.id = c.livro_id WHERE v.aluno_id = :id ORDER BY v.id, c.ciclo
            """,
            id));
  }

  /** O nome aparece na linha do tempo das turmas. */
  @Override
  public void apagar(Anonimizacao a) {
    if (a.alunoId() == null) return;
    List<Long> turmas =
        banco
            .sql("SELECT DISTINCT turma_id FROM vinculo WHERE aluno_id = ?")
            .param(a.alunoId())
            .query(Long.class)
            .list();
    movimentos.trocarNomeDoAluno(turmas, a.nomes(), Anonimizacao.ANONIMO);
  }
}
