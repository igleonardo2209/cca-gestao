package br.com.cca.gestao.alunos.aplicacao;

import br.com.cca.gestao.alunos.dominio.Aluno;
import br.com.cca.gestao.alunos.infra.AlunoRepository;
import br.com.cca.gestao.catalogo.aplicacao.UsoDosLivros;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Porta dos alunos para os demais módulos: só o que identifica a pessoa. */
@Service
@Transactional(readOnly = true)
public class CadastroDeAlunos implements UsoDosLivros {
  public record AlunoResumo(long id, String codigo, String nome) {}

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

  @Override
  public boolean emUso(long livroId) {
    return alunos.usamLivro(livroId);
  }
}
