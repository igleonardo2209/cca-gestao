package br.com.cca.gestao.turmas.infra;

import br.com.cca.gestao.turmas.dominio.Turma;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface TurmaRepository extends JpaRepository<Turma, Long> {
  List<Turma> findAllByOrderById();

  List<Turma> findBySituacaoOrderById(Turma.Situacao situacao);

  List<Turma> findByIdInOrderById(java.util.Collection<Long> ids);

  @Query("select count(t) > 0 from Turma t join t.ciclos c where c.livroId = :livroId")
  boolean usamLivro(long livroId);
}
