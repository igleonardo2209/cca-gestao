package br.com.cca.gestao.alunos.aplicacao;

import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import java.util.Optional;
import java.util.Set;

/** O que os alunos precisam das turmas. Quem responde é o módulo das turmas. */
public interface TurmasDosAlunos {
  /** Alunos que estão hoje nas turmas do professor. */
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
