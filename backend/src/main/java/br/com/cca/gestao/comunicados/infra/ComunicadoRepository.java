package br.com.cca.gestao.comunicados.infra;

import br.com.cca.gestao.comunicados.dominio.Comunicado;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface ComunicadoRepository extends JpaRepository<Comunicado, Long> {
  /** Do mais novo para o mais antigo. */
  @Query(
      "select c from Comunicado c where c.excluidoEm is null and c.publicacao <= :ate"
          + " order by c.publicacao desc, c.id desc")
  List<Comunicado> ate(LocalDate ate);

  @Query("select c from Comunicado c where c.id = :id and c.excluidoEm is null")
  Optional<Comunicado> achar(long id);
}
