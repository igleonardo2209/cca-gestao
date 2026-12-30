package br.com.cca.gestao.equipe.aplicacao;

/**
 * O que os outros módulos podem saber de alguém da equipe.
 *
 * @param tipo {@code professores} ou {@code funcionarios}
 */
public record Pessoa(
    long id, String codigo, String tipo, String nome, String email, String cargo, boolean ativo) {
  public boolean professor() {
    return "professores".equals(tipo);
  }
}
