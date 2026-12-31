package br.com.cca.gestao.catalogo.infra;

import br.com.cca.gestao.catalogo.dominio.Idioma;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface IdiomaRepository extends JpaRepository<Idioma, Long> {
  List<Idioma> findByAtivoTrueOrderByOrdem();

  List<Idioma> findAllByOrderByOrdem();

  Optional<Idioma> findByNome(String nome);
}
