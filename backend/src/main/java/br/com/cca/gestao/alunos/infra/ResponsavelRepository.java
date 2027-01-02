package br.com.cca.gestao.alunos.infra;

import br.com.cca.gestao.alunos.dominio.Responsavel;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ResponsavelRepository extends JpaRepository<Responsavel, Long> {
  List<Responsavel> findAllByOrderById();
}
