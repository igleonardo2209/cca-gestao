package br.com.cca.gestao.avaliacoes.infra;

import br.com.cca.gestao.avaliacoes.dominio.AvaliacaoDaTurma;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AvaliacaoRepository extends JpaRepository<AvaliacaoDaTurma, Long> {
  List<AvaliacaoDaTurma> findByTurmaIdInOrderById(Collection<Long> turmas);

  List<AvaliacaoDaTurma> findByThematicId(long thematicId);
}
