package br.com.cca.gestao.compartilhado.seguranca;

import java.util.Set;

/**
 * @param porTurma vale para as turmas que o cargo alcança: todas ou só as próprias
 * @param todasTurmas só faz sentido para quem alcança todas as turmas
 * @param somente cargos que podem receber, além da direção; {@code null} libera todos (D06)
 * @param requer sem esta, a permissão não tem efeito
 */
public record Permissao(
    String codigo, boolean porTurma, boolean todasTurmas, Set<Cargo> somente, String requer) {

  /** Pode ser dada a este cargo, com este alcance e o que já foi marcado? */
  public boolean cabe(Cargo cargo, Alcance alcance, Set<String> marcadas) {
    return (somente == null || somente.contains(cargo))
        && !(todasTurmas && alcance != Alcance.TODOS)
        && (requer == null || marcadas.contains(requer));
  }
}
