package br.com.cca.gestao.avaliacoes.infra;

import br.com.cca.gestao.avaliacoes.dominio.Observacao;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ObservacaoRepository extends JpaRepository<Observacao, Long> {
  List<Observacao> findByTurmaIdAndCicloAndAlunoIdOrderById(long turmaId, int ciclo, long alunoId);
}
