package br.com.cca.gestao.catalogo.infra;

import br.com.cca.gestao.catalogo.dominio.Idioma;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface IdiomaRepository extends JpaRepository<Idioma, Long> {
  List<Idioma> findByAtivoTrueOrderByOrdem();

  Optional<Idioma> findByNome(String nome);

  /** A sequência envolve vários livros: grava-se um por vez. */
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select i from Idioma i order by i.id")
  List<Idioma> travarTodos();
}
