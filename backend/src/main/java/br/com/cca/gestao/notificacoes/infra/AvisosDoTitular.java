package br.com.cca.gestao.notificacoes.infra;

import br.com.cca.gestao.compartilhado.privacidade.Anonimizacao;
import br.com.cca.gestao.compartilhado.privacidade.DadosPessoais;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** Avisos que citam a pessoa. Os outros não têm nome de aluno. */
@Component
class AvisosDoTitular implements DadosPessoais {
  private final JdbcClient banco;

  AvisosDoTitular(JdbcClient banco) {
    this.banco = banco;
  }

  @Override
  public void apagar(Anonimizacao a) {
    banco
        .sql("DELETE FROM notificacao WHERE dados->>'aluno' IN (:nomes)")
        .param("nomes", a.nomes())
        .update();
  }
}
