package br.com.cca.gestao.turmas.aplicacao;

import java.util.Collection;
import java.util.Map;
import java.util.Set;

/** O que as turmas precisam dos resultados. Implementada pelo módulo das avaliações. */
public interface AprovadosNasTurmas {
  /** Os livros de cada turma, pelo número, em que alguém foi aprovado. */
  Map<Long, Set<Integer>> livrosComAprovados(Collection<Long> turmas);
}
