package br.com.cca.gestao.planejamento.infra;

import br.com.cca.gestao.planejamento.dominio.Plano;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PlanoRepository extends JpaRepository<Plano, Long> {
  Optional<Plano> findByTurmaIdAndData(long turmaId, LocalDate data);

  List<Plano> findByDataBetween(LocalDate de, LocalDate ate);

  List<Plano> findBySituacaoAndDataGreaterThanEqualOrderByData(
      Plano.Situacao situacao, LocalDate data);
}
