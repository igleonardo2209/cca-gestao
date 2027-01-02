package br.com.cca.gestao.catalogo.infra;

import br.com.cca.gestao.catalogo.dominio.Livro;
import java.util.List;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LivroRepository extends JpaRepository<Livro, Long> {
  @EntityGraph(attributePaths = "idioma")
  List<Livro> findAllByOrderById();
}
