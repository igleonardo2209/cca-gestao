package br.com.cca.gestao.solicitacoes.infra;

import br.com.cca.gestao.solicitacoes.dominio.Solicitacao;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SolicitacaoRepository extends JpaRepository<Solicitacao, Long> {
  List<Solicitacao> findAllByOrderById();

  List<Solicitacao> findByAutorIdOrSetorInOrderById(
      long autorId, Collection<Solicitacao.Setor> setores);
}
