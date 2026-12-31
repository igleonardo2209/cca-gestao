package br.com.cca.gestao.acesso.infra;

import br.com.cca.gestao.compartilhado.privacidade.DadosPessoais;
import br.com.cca.gestao.compartilhado.privacidade.Secao;
import br.com.cca.gestao.compartilhado.privacidade.Secoes;
import br.com.cca.gestao.compartilhado.privacidade.Titular;
import java.util.List;
import org.springframework.stereotype.Component;

/** A conta de quem trabalha na escola. */
@Component
class ContaDoTitular implements DadosPessoais {
  private final Secoes secoes;

  ContaDoTitular(Secoes secoes) {
    this.secoes = secoes;
  }

  @Override
  public List<Secao> exportar(Titular.Tipo tipo, long id) {
    if (tipo != Titular.Tipo.equipe) return List.of();
    return List.of(
        secoes.ler(
            "acesso",
            "email usuario cargo ativo",
            """
            SELECT email, usuario, cargo, ativo FROM usuario WHERE colaborador_id = :id
            """,
            id));
  }
}
