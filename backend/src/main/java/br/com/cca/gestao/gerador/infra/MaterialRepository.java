package br.com.cca.gestao.gerador.infra;

import br.com.cca.gestao.gerador.dominio.Material;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MaterialRepository extends JpaRepository<Material, Long> {
  List<Material> findAllByOrderById();
}
