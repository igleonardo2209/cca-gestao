package br.com.cca.gestao.thematic.infra;

import br.com.cca.gestao.thematic.dominio.Thematic;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ThematicRepository extends JpaRepository<Thematic, Long> {
  List<Thematic> findByTurmaIdIn(Collection<Long> turmas);

  List<Thematic> findByTurmaIdInAndDataBetweenOrderByDataAscIdAsc(
      Collection<Long> turmas, LocalDate de, LocalDate ate);

  List<Thematic> findByPontosNotNullOrderByDataAscIdAsc();

  boolean existsByTurmaIdAndData(long turmaId, LocalDate data);
}
