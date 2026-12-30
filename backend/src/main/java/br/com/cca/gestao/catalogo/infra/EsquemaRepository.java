package br.com.cca.gestao.catalogo.infra;

import br.com.cca.gestao.catalogo.dominio.EsquemaAvaliacao;
import br.com.cca.gestao.catalogo.dominio.EsquemaAvaliacao.Situacao;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EsquemaRepository extends JpaRepository<EsquemaAvaliacao, Long> {
  List<EsquemaAvaliacao> findBySituacaoNot(Situacao fora);

  Optional<EsquemaAvaliacao> findByLivroIdAndSituacao(long livroId, Situacao situacao);
}
