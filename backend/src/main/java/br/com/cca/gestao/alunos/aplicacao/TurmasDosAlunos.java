package br.com.cca.gestao.alunos.aplicacao;

import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Horario;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/** O que os alunos precisam das turmas. Quem responde é o módulo das turmas. */
public interface TurmasDosAlunos {
  /**
   * A passagem de um aluno por uma turma.
   *
   * @param chave endereço das notas do livro que a turma usava
   */
  record Passagem(
      long id,
      String chave,
      String nome,
      String idioma,
      String livro,
      String professor,
      int ano,
      List<Horario> horarios,
      LocalDate inicio,
      LocalDate fim,
      String saida) {}

  /** A atual primeiro. */
  Map<Long, List<Passagem>> de(Collection<Long> alunos);

  /** Alunos que estão hoje nas turmas do professor, inclusive nas que ele substitui. */
  Set<Long> doProfessor(long colaboradorId);

  /** Nome da turma em que o aluno está no idioma. */
  Optional<String> turmaAtual(long alunoId, long idiomaId);

  /**
   * Tira o aluno das turmas em que está, por interrupção.
   *
   * @param idiomaId {@code null} para todas
   */
  void interromper(long alunoId, Long idiomaId, UsuarioAtual quem);
}
