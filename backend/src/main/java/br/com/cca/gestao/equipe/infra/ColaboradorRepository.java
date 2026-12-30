package br.com.cca.gestao.equipe.infra;

import br.com.cca.gestao.equipe.dominio.Colaborador;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface ColaboradorRepository extends JpaRepository<Colaborador, Long> {
  List<Colaborador> findByAtivoTrueAndTipoNotOrderByNome(Colaborador.Tipo fora);

  @Query("select count(c) from Colaborador c where c.tipo = :tipo")
  long contar(Colaborador.Tipo tipo);
}
