package br.com.cca.gestao.gerador.infra;

import br.com.cca.gestao.gerador.dominio.PedidoDeLivro;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PedidoDeLivroRepository extends JpaRepository<PedidoDeLivro, Long> {
  List<PedidoDeLivro> findAllByOrderById();
}
