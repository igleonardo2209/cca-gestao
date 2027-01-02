package br.com.cca.gestao.frequencia.infra;

import br.com.cca.gestao.compartilhado.valor.Paginas;
import br.com.cca.gestao.frequencia.dominio.Aula;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface AulaRepository extends JpaRepository<Aula, Long> {
  Optional<Aula> findByTurmaIdAndData(long turmaId, LocalDate data);

  List<Aula> findByTurmaIdOrderByDataDesc(long turmaId);

  interface ComPaginas {
    long getTurmaId();

    int getCiclo();

    LocalDate getData();

    Paginas getPaginas();
  }

  /**
   * @param turmaId {@code null} para todas
   */
  @Query(
      "select a.turmaId as turmaId, a.ciclo as ciclo, a.data as data, a.paginas as paginas from"
          + " Aula a where a.paginas is not null and (:turmaId is null or a.turmaId = :turmaId)"
          + " order by a.data")
  List<ComPaginas> comPaginas(Long turmaId);

  List<Aula> findByDataGreaterThanEqual(LocalDate data);
}
