package br.com.cca.gestao.lgpd.infra;

import br.com.cca.gestao.compartilhado.privacidade.Titular;
import br.com.cca.gestao.lgpd.dominio.PedidoLgpd;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface PedidoRepository extends JpaRepository<PedidoLgpd, Long> {
  List<PedidoLgpd> findAllByOrderByIdDesc();

  List<PedidoLgpd> findByTitularTipoAndTitularId(Titular.Tipo tipo, long id);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select p from PedidoLgpd p where p.id = :id")
  Optional<PedidoLgpd> travar(long id);
}
