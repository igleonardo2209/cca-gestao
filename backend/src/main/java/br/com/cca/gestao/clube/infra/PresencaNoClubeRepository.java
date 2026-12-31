package br.com.cca.gestao.clube.infra;

import br.com.cca.gestao.clube.dominio.PresencaNoClube;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface PresencaNoClubeRepository extends JpaRepository<PresencaNoClube, Long> {
  interface Contagem {
    long getEncontro();

    int getPresentes();
  }

  List<PresencaNoClube> findByEncontroIdOrderById(long encontroId);

  @Query(
      "SELECT p FROM PresencaNoClube p JOIN FETCH p.encontro e WHERE p.alunoId = ?1"
          + " ORDER BY e.data DESC, e.inicio DESC, e.id DESC")
  List<PresencaNoClube> doAluno(long alunoId);

  @Query(
      "SELECT p.encontro.id AS encontro, CAST(count(p) AS integer) AS presentes"
          + " FROM PresencaNoClube p GROUP BY p.encontro.id")
  List<Contagem> contar();
}
