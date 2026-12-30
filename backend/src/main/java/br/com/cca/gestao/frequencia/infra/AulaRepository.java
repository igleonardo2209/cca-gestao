package br.com.cca.gestao.frequencia.infra;

import br.com.cca.gestao.frequencia.dominio.Aula;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AulaRepository extends JpaRepository<Aula, Long> {
  Optional<Aula> findByTurmaIdAndData(long turmaId, LocalDate data);

  List<Aula> findByTurmaIdOrderByDataDesc(long turmaId);

  List<Aula> findByDataGreaterThanEqual(LocalDate data);
}
