package br.com.cca.gestao.compartilhado.auditoria;

/**
 * Entidade cujas gravações são auditadas sozinhas. Toda entidade é {@code Auditavel} ou {@link
 * ForaDaAuditoria}: um teste confere.
 */
public interface Auditavel {
  Registro registro();

  /**
   * De quem ou do que é o registro.
   *
   * @param pessoaTipo equipe, alunos ou responsaveis; o nome é buscado na leitura
   */
  record Registro(
      String modulo,
      String tipo,
      String id,
      String pessoaTipo,
      Long pessoaId,
      String texto,
      String rota) {}
}
