package br.com.cca.gestao.turmas.aplicacao;

import java.util.List;

/** O que as turmas precisam das notas. Implementada pelo módulo das avaliações. */
public interface ProvasComecadas {
  /**
   * Até onde a turma já chegou: a última prova com nota ou com data que passou.
   *
   * @param provas todas as do livro, pelas unidades
   * @return a partir de 1
   */
  int atual(long turmaId, int ciclo, List<String> provas);
}
