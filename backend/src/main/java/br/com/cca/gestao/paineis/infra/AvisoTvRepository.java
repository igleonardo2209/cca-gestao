package br.com.cca.gestao.paineis.infra;

import br.com.cca.gestao.paineis.dominio.AvisoTv;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AvisoTvRepository extends JpaRepository<AvisoTv, Long> {
  List<AvisoTv> findAllByOrderByInicioDescIdDesc();
}
