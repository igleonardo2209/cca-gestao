package br.com.cca.gestao.gerador.infra;

import br.com.cca.gestao.compartilhado.privacidade.Anonimizacao;
import br.com.cca.gestao.compartilhado.privacidade.DadosPessoais;
import br.com.cca.gestao.compartilhado.privacidade.Secao;
import br.com.cca.gestao.compartilhado.privacidade.Secoes;
import br.com.cca.gestao.compartilhado.privacidade.Titular;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

@Component
class PedidosDoTitular implements DadosPessoais {
  private final JdbcClient banco;
  private final Secoes secoes;

  PedidosDoTitular(JdbcClient banco, Secoes secoes) {
    this.banco = banco;
    this.secoes = secoes;
  }

  @Override
  public List<Secao> exportar(Titular.Tipo tipo, long id) {
    if (tipo != Titular.Tipo.alunos) return List.of();
    return List.of(
        secoes.ler(
            "pedidos_livros",
            "livro chegada entrega valor pagador forma pedidoEm",
            """
            SELECT l.nome, p.chegada, p.entrega, p.valor / 100.0, p.pagador, p.forma, p.pedido_em
            FROM pedido_livro p JOIN livro l ON l.id = p.livro_id
            WHERE p.aluno_id = :id ORDER BY p.id
            """,
            id));
  }

  @Override
  public void apagar(Anonimizacao a) {
    if (a.alunoId() != null)
      banco.sql("DELETE FROM pedido_livro WHERE aluno_id = ?").param(a.alunoId()).update();
    // Quem pagou pode ser o responsável de um aluno que continua.
    if (!a.nomes().isEmpty())
      banco
          .sql("UPDATE pedido_livro SET pagador = :anonimo WHERE pagador IN (:nomes)")
          .param("anonimo", Anonimizacao.ANONIMO)
          .param("nomes", a.nomes())
          .update();
  }
}
