package br.com.cca.gestao.thematic.infra;

import br.com.cca.gestao.compartilhado.privacidade.Anonimizacao;
import br.com.cca.gestao.compartilhado.privacidade.DadosPessoais;
import br.com.cca.gestao.compartilhado.privacidade.Secao;
import br.com.cca.gestao.compartilhado.privacidade.Secoes;
import br.com.cca.gestao.compartilhado.privacidade.Titular;
import java.util.List;
import org.springframework.stereotype.Component;

/** Os quatro critérios do aluno em cada Thematic Class. */
@Component
class ThematicDoTitular implements DadosPessoais {
  private final Secoes secoes;

  ThematicDoTitular(Secoes secoes) {
    this.secoes = secoes;
  }

  @Override
  public List<Secao> exportar(Titular.Tipo tipo, long id) {
    if (tipo != Titular.Tipo.alunos) return List.of();
    return List.of(
        secoes.ler(
            "thematic",
            "data conteudo fala desenvoltura criatividade capricho",
            """
            SELECT t.data, t.tema, n.fala, n.desenvoltura, n.criatividade, n.capricho
            FROM nota_thematic n JOIN thematic t ON t.id = n.thematic_id
            WHERE n.aluno_id = :id ORDER BY t.data, t.id
            """,
            id));
  }

  /** Só há o número do aluno: ficam, como as outras notas. */
  @Override
  public void apagar(Anonimizacao a) {}
}
