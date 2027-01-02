package br.com.cca.gestao.anoletivo.infra;

import br.com.cca.gestao.anoletivo.dominio.AnoLetivo;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AnoLetivoRepository extends JpaRepository<AnoLetivo, Integer> {
  List<AnoLetivo> findAllByOrderByAnoDesc();
}
