package br.com.cca.gestao.gerador.infra;

import br.com.cca.gestao.gerador.dominio.PedidoDeLivro;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PedidoDeLivroRepository extends JpaRepository<PedidoDeLivro, Long> {
  List<PedidoDeLivro> findAllByOrderById();

  boolean existsByAlunoIdAndLivroIdAndPedidoEmIsNotNull(long alunoId, long livroId);

  List<PedidoDeLivro> findByPedidoEmIsNotNullOrderByPedidoEmDescIdDesc();

  Optional<PedidoDeLivro> findFirstByAlunoIdAndLivroIdAndPedidoEmIsNullOrderByIdDesc(
      long alunoId, long livroId);
}
