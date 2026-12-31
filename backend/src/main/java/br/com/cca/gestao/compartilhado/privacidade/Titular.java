package br.com.cca.gestao.compartilhado.privacidade;

/**
 * De quem são os dados pessoais.
 *
 * @param codigo do aluno; vazio nos outros
 * @param anonimizavel se já pode ser anonimizado
 */
public record Titular(
    Tipo tipo, long id, String nome, String codigo, boolean anonimizavel, boolean anonimizado) {
  /** Escrito como nas telas e na auditoria. */
  public enum Tipo {
    alunos,
    responsaveis,
    equipe
  }
}
