package br.com.cca.gestao.frequencia.aplicacao;

import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;

/** O que as tarefas de casa precisam das notas. Implementada pelo módulo das avaliações. */
public interface TravaDasTarefas {
  /**
   * As notas do livro não podem mudar agora: finalizadas, ou de um livro que já fechou.
   *
   * @param emCurso é o livro atual de uma turma ativa
   */
  boolean notasFechadas(long turmaId, int ciclo, boolean emCurso, UsuarioAtual quem);
}
