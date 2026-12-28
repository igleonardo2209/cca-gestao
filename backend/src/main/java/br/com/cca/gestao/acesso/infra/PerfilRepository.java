package br.com.cca.gestao.acesso.infra;

import br.com.cca.gestao.acesso.dominio.Perfil;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface PerfilRepository extends JpaRepository<Perfil, Cargo> {
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select p from Perfil p where p.cargo = :cargo")
  Perfil travar(Cargo cargo);
}
