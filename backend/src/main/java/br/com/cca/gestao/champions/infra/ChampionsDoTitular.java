package br.com.cca.gestao.champions.infra;

import br.com.cca.gestao.compartilhado.privacidade.Anonimizacao;
import br.com.cca.gestao.compartilhado.privacidade.DadosPessoais;
import br.com.cca.gestao.compartilhado.privacidade.Secao;
import br.com.cca.gestao.compartilhado.privacidade.Secoes;
import br.com.cca.gestao.compartilhado.privacidade.Titular;
import java.util.List;
import org.springframework.stereotype.Component;

/** Os pontos lançados à mão com o nome do aluno. Os outros saem do clube e da Thematic Class. */
@Component
class ChampionsDoTitular implements DadosPessoais {
  private final Secoes secoes;

  ChampionsDoTitular(Secoes secoes) {
    this.secoes = secoes;
  }

  @Override
  public List<Secao> exportar(Titular.Tipo tipo, long id) {
    if (tipo != Titular.Tipo.alunos) return List.of();
    return List.of(
        secoes.ler(
            "champions",
            "data criterio pontos",
            """
            SELECT p.semana, c.nome, p.pontos
            FROM aluno_no_champions a JOIN ponto_champions p ON p.id = a.ponto_id
            JOIN criterio_champions c ON c.id = p.criterio_id
            WHERE a.aluno_id = :id ORDER BY p.semana, p.id
            """,
            id));
  }

  /** Só há o número do aluno: os pontos ficam, porque são da turma. */
  @Override
  public void apagar(Anonimizacao a) {}
}
