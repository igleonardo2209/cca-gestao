package br.com.cca.gestao.acesso.infra;

import br.com.cca.gestao.acesso.dominio.Usuario;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import jakarta.persistence.LockModeType;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface UsuarioRepository extends JpaRepository<Usuario, Long> {
  /** Segura a linha: tentativas simultâneas são contadas uma a uma. */
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select u from Usuario u where u.email = :login or u.usuario = :login")
  Optional<Usuario> travarPorLogin(String login);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select u from Usuario u where u.id = :id")
  Optional<Usuario> travar(long id);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select u from Usuario u where u.colaboradorId = :colaboradorId")
  Optional<Usuario> travarPorColaborador(long colaboradorId);

  Optional<Usuario> findByColaboradorId(long colaboradorId);

  Optional<Usuario> findByEmail(String email);

  Optional<Usuario> findByUsuario(String usuario);

  List<Usuario> findByCargoIn(Collection<Cargo> cargos);
}
