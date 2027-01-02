package br.com.cca.gestao.calendario.infra;

import br.com.cca.gestao.calendario.dominio.Evento;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface EventoRepository extends JpaRepository<Evento, Long> {
  @Query(
      "select e from Evento e where e.excluidoEm is null and e.inicio <= :ate and e.fim >= :de"
          + " order by e.id")
  List<Evento> entre(LocalDate de, LocalDate ate);

  @Query("select e from Evento e where e.id = :id and e.excluidoEm is null")
  Optional<Evento> achar(long id);

  @Query(
      "select e from Evento e where e.excluidoEm is null and e.geral and e.tipo not in :menos"
          + " order by e.id")
  List<Evento> daEscola(Collection<Evento.Tipo> menos);
}
