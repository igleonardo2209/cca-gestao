package br.com.cca.gestao.alunos.infra;

import br.com.cca.gestao.alunos.aplicacao.AlunosVisiveis;
import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos;
import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos.AlunoResumo;
import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos.ParaEscolha;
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

  @Query(
      "select new br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos$Aniversario(a.id, a.nome,"
          + " a.nascimento) from Aluno a where a.situacao = :situacao and not a.anonimizado"
          + " and month(a.nascimento) = :mes order by a.id")
  List<CadastroDeAlunos.Aniversario> aniversarios(int mes, Aluno.Situacao situacao);

  @Query(
      "select new br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos$AlunoResumo(a.id, a.codigo,"
          + " a.nome) from Aluno a where a.id in :ids")
  List<AlunoResumo> resumos(Collection<Long> ids);

  @Query(
      "select new br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos$AlunoResumo(a.id, a.codigo,"
          + " a.nome) from Aluno a join a.percursos p where a.situacao = :situacao and p.livroId ="
          + " :livroId and p.situacao = :percurso order by a.id")
  List<AlunoResumo> cursando(
      long livroId, Aluno.Situacao situacao, Aluno.SituacaoPercurso percurso);

  @Query("select count(a) > 0 from Aluno a join a.percursos p where p.livroId = :livroId")
  boolean usamLivro(long livroId);

  @Query(
      "select count(a) > 0 from Aluno a join a.nivelamentos n where n.idiomaId = :idiomaId and"
          + " n.nivel = :nivel")
  boolean nivelados(long idiomaId, String nivel);

  @Query(
      "select new br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos$ParaEscolha(a.id, a.codigo,"
          + " a.nome, a.situacao = :ativo) from Aluno a order by a.nomeBusca, a.id")
  List<ParaEscolha> paraEscolha(Aluno.Situacao ativo);

  @Query(
      "select new br.com.cca.gestao.alunos.aplicacao.AlunosVisiveis$Visto(a.id, a.codigo, a.nome,"
          + " a.nascimento, a.entrada, a.situacao, a.anonimizado) from Aluno a order by a.id")
  List<AlunosVisiveis.Visto> vistos();

  @Query(
      "select new br.com.cca.gestao.alunos.aplicacao.AlunosVisiveis$NoIdioma(p.idiomaId,"
          + " count(distinct a.id)) from Aluno a join a.percursos p where a.situacao = :situacao"
          + " and p.situacao = :percurso group by p.idiomaId")
  List<AlunosVisiveis.NoIdioma> porIdioma(Aluno.Situacao situacao, Aluno.SituacaoPercurso percurso);

  @Query(value = "select nextval('aluno_codigo_seq')", nativeQuery = true)
  long proximoNumero();
}
