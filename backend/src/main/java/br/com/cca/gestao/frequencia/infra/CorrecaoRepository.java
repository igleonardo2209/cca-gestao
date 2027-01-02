package br.com.cca.gestao.frequencia.infra;

import br.com.cca.gestao.frequencia.dominio.Correcao;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CorrecaoRepository extends JpaRepository<Correcao, Long> {
  List<Correcao> findByAulaIdOrderByIdDesc(long aulaId);

  Optional<Correcao> findByAulaIdAndSituacao(long aulaId, Correcao.Situacao situacao);

  List<Correcao> findBySituacaoOrderById(Correcao.Situacao situacao);
}
