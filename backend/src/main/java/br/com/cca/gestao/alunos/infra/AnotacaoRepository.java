package br.com.cca.gestao.alunos.infra;

import br.com.cca.gestao.alunos.dominio.Anotacao;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AnotacaoRepository extends JpaRepository<Anotacao, Long> {
  List<Anotacao> findByAlunoIdOrderByEmDescIdDesc(long alunoId);

  Optional<Anotacao> findByIdAndAlunoId(long id, long alunoId);
}
