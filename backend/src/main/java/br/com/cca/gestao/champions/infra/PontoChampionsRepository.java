package br.com.cca.gestao.champions.infra;

import br.com.cca.gestao.champions.dominio.PontoChampions;
import java.time.LocalDate;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PontoChampionsRepository extends JpaRepository<PontoChampions, Long> {
  List<PontoChampions> findAllByOrderById();

  List<PontoChampions> findBySemanaOrderById(LocalDate semana);
}
