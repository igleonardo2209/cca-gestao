package br.com.cca.gestao.alunos.infra;

import br.com.cca.gestao.alunos.dominio.Aluno;
import jakarta.persistence.LockModeType;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface AlunoRepository extends JpaRepository<Aluno, Long> {
  /** O bastante para reconhecer um cadastro repetido. */
  record Chave(
      long id, String codigo, String nome, String nomeBusca, LocalDate nascimento, String cpf) {}

  List<Aluno> findAllByOrderById();

  List<Aluno> findByIdInOrderById(Collection<Long> ids);

  @Query("select a from Aluno a join a.responsaveis v where v.responsavelId = :id order by a.id")
  List<Aluno> doResponsavel(long id);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select a from Aluno a where a.id = :id")
  Optional<Aluno> travar(long id);

  @Query(
      "select new br.com.cca.gestao.alunos.infra.AlunoRepository$Chave(a.id, a.codigo, a.nome,"
          + " a.nomeBusca, a.nascimento, a.cpf) from Aluno a where not a.anonimizado order by a.id")
  List<Chave> chaves();

  /** Um cadastro por vez: duas pessoas não criam o mesmo aluno ao mesmo tempo. */
  @Query(value = "select 1 from (select pg_advisory_xact_lock(7001)) x", nativeQuery = true)
  int enfileirar();

  @Query(value = "select nextval('aluno_codigo_seq')", nativeQuery = true)
  long proximoNumero();
}
