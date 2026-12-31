package br.com.cca.gestao.avaliacoes.infra;

import br.com.cca.gestao.avaliacoes.dominio.Fechamento;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FechamentoRepository extends JpaRepository<Fechamento, Long> {
  List<Fechamento> findByTurmaIdIn(Collection<Long> turmas);

  Optional<Fechamento> findByTurmaIdAndCiclo(long turmaId, int ciclo);
}
