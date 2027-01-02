package br.com.cca.gestao.turmas.infra;

import br.com.cca.gestao.turmas.dominio.Substituicao;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SubstituicaoRepository extends JpaRepository<Substituicao, Long> {
  List<Substituicao> findByTurmaIdOrderByInicioDescIdDesc(long turmaId);

  Optional<Substituicao> findByIdAndTurmaId(long id, long turmaId);

  /** As que valem no dia ou depois. */
  List<Substituicao> findByFimGreaterThanEqualOrderById(LocalDate dia);
}
