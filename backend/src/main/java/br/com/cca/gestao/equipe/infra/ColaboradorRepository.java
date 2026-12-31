package br.com.cca.gestao.equipe.infra;

import br.com.cca.gestao.equipe.dominio.Colaborador;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface ColaboradorRepository extends JpaRepository<Colaborador, Long> {
  List<Colaborador> findByAtivoTrueAndTipoNotOrderByNome(Colaborador.Tipo fora);

  List<Colaborador> findByTipoOrderById(Colaborador.Tipo tipo);

  Optional<Colaborador> findByTipoAndCpf(Colaborador.Tipo tipo, String cpf);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select c from Colaborador c where c.id = :id and c.tipo = :tipo")
  Optional<Colaborador> travar(long id, Colaborador.Tipo tipo);

  @Query(
      value = "select exists (select 1 from colaborador where :idioma = any(idiomas))",
      nativeQuery = true)
  boolean daoIdioma(String idioma);

  Optional<Colaborador> findByIdAndTipo(long id, Colaborador.Tipo tipo);

  @Query("select count(c) from Colaborador c where c.tipo = :tipo")
  long contar(Colaborador.Tipo tipo);
}
