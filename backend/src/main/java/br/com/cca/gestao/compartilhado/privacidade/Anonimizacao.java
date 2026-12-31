package br.com.cca.gestao.compartilhado.privacidade;

import java.util.Set;

/**
 * @param alunoId {@code null} quando é só de responsável
 * @param nomes os que as pessoas tiveram no sistema
 */
public record Anonimizacao(Long alunoId, Set<Long> responsaveis, Set<String> nomes) {
  public static final String ANONIMO = "Anonimizado";

  @Override
  public String toString() {
    return "Anonimizacao[…]";
  }
}
