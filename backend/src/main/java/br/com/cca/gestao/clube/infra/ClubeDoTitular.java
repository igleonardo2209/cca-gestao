package br.com.cca.gestao.clube.infra;

import br.com.cca.gestao.compartilhado.privacidade.Anonimizacao;
import br.com.cca.gestao.compartilhado.privacidade.DadosPessoais;
import br.com.cca.gestao.compartilhado.privacidade.Secao;
import br.com.cca.gestao.compartilhado.privacidade.Secoes;
import br.com.cca.gestao.compartilhado.privacidade.Titular;
import java.util.List;
import org.springframework.stereotype.Component;

/** Os encontros a que o aluno foi. */
@Component
class ClubeDoTitular implements DadosPessoais {
  private final Secoes secoes;

  ClubeDoTitular(Secoes secoes) {
    this.secoes = secoes;
  }

  @Override
  public List<Secao> exportar(Titular.Tipo tipo, long id) {
    if (tipo != Titular.Tipo.alunos) return List.of();
    return List.of(
        secoes.ler(
            "clube",
            "data conteudo resultado",
            """
            SELECT e.data, e.tema, CASE WHEN p.venceu THEN 'VENCEU' ELSE 'PRESENTE' END
            FROM presenca_no_clube p JOIN encontro e ON e.id = p.encontro_id
            WHERE p.aluno_id = :id ORDER BY e.data, e.inicio, e.id
            """,
            id));
  }

  /** Só há o número do aluno: a presença fica, porque os pontos são da turma. */
  @Override
  public void apagar(Anonimizacao a) {}
}
