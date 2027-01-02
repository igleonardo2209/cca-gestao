package br.com.cca.gestao.equipe.infra;

import br.com.cca.gestao.equipe.dominio.Ausencia;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AusenciaRepository extends JpaRepository<Ausencia, Long> {
  List<Ausencia> findByColaboradorIdInOrderById(Collection<Long> ids);

  Optional<Ausencia> findByIdAndColaboradorId(long id, long colaboradorId);
}
