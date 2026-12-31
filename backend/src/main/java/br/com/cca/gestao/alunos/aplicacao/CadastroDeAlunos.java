package br.com.cca.gestao.alunos.aplicacao;

import br.com.cca.gestao.alunos.dominio.Aluno;
import br.com.cca.gestao.alunos.infra.AlunoRepository;
import br.com.cca.gestao.catalogo.aplicacao.UsoDosIdiomas;
import br.com.cca.gestao.catalogo.aplicacao.UsoDosLivros;
import br.com.cca.gestao.compartilhado.valor.Datas;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Porta dos alunos para os demais módulos: só o que identifica a pessoa. */
@Service
@Transactional(readOnly = true)
public class CadastroDeAlunos implements UsoDosLivros, UsoDosIdiomas {
  public record AlunoResumo(long id, String codigo, String nome) {}

  public record ParaEscolha(long id, String codigo, String nome, boolean ativo) {}

  /** O que sai nos documentos oficiais. */
  public record Identidade(long id, String codigo, String nome, String nascimento, String cpf) {
    /** Sem dado pessoal em registro que imprima o objeto. */
    @Override
    public String toString() {
      return "Identidade[…]";
    }
  }

  /**
   * @param livros os que ele está cursando
   */
  public record ParaDocumento(Identidade identidade, boolean ativo, List<Long> livros) {}

  public record LivroDoAluno(long idiomaId, long livroId) {}

  /**
   * @param situacao ATIVO, INATIVO ou DESISTENTE
   * @param livros um por idioma que ele estuda ou estudou
   */
  public record NoCadastro(
      AlunoResumo aluno, String situacao, LocalDate entrada, List<LivroDoAluno> livros) {}

  private final AlunoRepository alunos;

  CadastroDeAlunos(AlunoRepository alunos) {
    this.alunos = alunos;
  }

  public Map<Long, AlunoResumo> achar(Collection<Long> ids) {
    return alunos.resumos(ids).stream()
        .collect(Collectors.toMap(AlunoResumo::id, Function.identity()));
  }

  /** Alunos ativos que estão neste livro. */
  public List<AlunoResumo> cursando(long livroId) {
    return alunos.cursando(livroId, Aluno.Situacao.ATIVO, Aluno.SituacaoPercurso.EM_CURSO);
  }

  public List<ParaEscolha> paraEscolha() {
    return alunos.paraEscolha(Aluno.Situacao.ATIVO);
  }

  /** Quem chama confere a permissão de ver o CPF e o nascimento. */
  public Optional<ParaDocumento> paraDocumento(long id) {
    return alunos
        .findById(id)
        .map(a -> {
          Aluno.Dados d = a.dados();
          return new ParaDocumento(
              new Identidade(a.id(), a.codigo(), a.nome(), Datas.texto(d.nascimento()), d.cpf()),
              a.situacao() == Aluno.Situacao.ATIVO,
              a.percursos().stream()
                  .filter(p -> p.situacao() == Aluno.SituacaoPercurso.EM_CURSO)
                  .map(Aluno.Percurso::livroId)
                  .toList());
        });
  }

  /** O cadastro inteiro, na ordem em que foi feito. */
  public List<NoCadastro> todos() {
    return alunos.findAllByOrderById().stream()
        .map(a ->
            new NoCadastro(
                new AlunoResumo(a.id(), a.codigo(), a.nome()),
                a.situacao().name(),
                a.dados().entrada(),
                a.percursos().stream()
                    .map(p -> new LivroDoAluno(p.idiomaId(), p.livroId()))
                    .toList()))
        .toList();
  }

  @Override
  public boolean nivelCitado(long idiomaId, String nivel) {
    return alunos.nivelados(idiomaId, nivel);
  }

  @Override
  public boolean emUso(long livroId) {
    return alunos.usamLivro(livroId);
  }
}
