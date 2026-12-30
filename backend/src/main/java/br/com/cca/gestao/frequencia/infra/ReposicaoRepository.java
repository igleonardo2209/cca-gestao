package br.com.cca.gestao.frequencia.infra;

import br.com.cca.gestao.frequencia.dominio.Reposicao;
import java.time.LocalDate;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ReposicaoRepository extends JpaRepository<Reposicao, Long> {
  List<Reposicao> findByTurmaIdAndDataFalta(long turmaId, LocalDate dataFalta);

  List<Reposicao> findByDataAndSituacaoNot(LocalDate data, Reposicao.Situacao situacao);

  List<Reposicao> findAllByOrderByDataAscInicioAscIdAsc();
}
