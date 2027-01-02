package br.com.cca.gestao.clube.infra;

import br.com.cca.gestao.clube.dominio.Encontro;
import java.time.LocalDate;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EncontroRepository extends JpaRepository<Encontro, Long> {
  List<Encontro> findAllByOrderByDataAscInicioAscIdAsc();

  List<Encontro> findByProfessorIdOrderByDataAscInicioAscIdAsc(long professorId);

  List<Encontro> findByProfessorIdAndData(long professorId, LocalDate data);

  List<Encontro> findByProfessorIdAndDataGreaterThanEqualOrderByDataAscInicioAscIdAsc(
      long professorId, LocalDate de);

  boolean existsByIdiomaId(long idiomaId);
}
