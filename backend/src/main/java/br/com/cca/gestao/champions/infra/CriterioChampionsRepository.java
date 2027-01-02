package br.com.cca.gestao.champions.infra;

import br.com.cca.gestao.champions.dominio.CriterioChampions;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CriterioChampionsRepository extends JpaRepository<CriterioChampions, Long> {
  List<CriterioChampions> findByRemovidoFalseOrderById();

  Optional<CriterioChampions> findByIdAndRemovidoFalse(long id);
}
