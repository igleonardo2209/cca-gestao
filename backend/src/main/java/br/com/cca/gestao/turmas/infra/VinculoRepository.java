package br.com.cca.gestao.turmas.infra;

import br.com.cca.gestao.turmas.dominio.Vinculo;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface VinculoRepository extends JpaRepository<Vinculo, Long> {
  List<Vinculo> findByFimIsNullOrderById();

  List<Vinculo> findByTurmaIdOrderById(long turmaId);

  List<Vinculo> findByTurmaIdInOrderById(Collection<Long> turmas);

  List<Vinculo> findByAlunoIdInOrderById(Collection<Long> alunos);

  List<Vinculo> findByAlunoIdAndFimIsNullOrderById(long alunoId);
}
