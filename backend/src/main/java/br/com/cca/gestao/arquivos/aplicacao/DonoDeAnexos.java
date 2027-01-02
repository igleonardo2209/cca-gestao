package br.com.cca.gestao.arquivos.aplicacao;

import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;

/** Um módulo cujos registros têm anexos. O anexo abre para quem abre o registro. */
public interface DonoDeAnexos {
  /** O mesmo tipo que o registro usa na auditoria. */
  String tipo();

  boolean abre(long registroId, UsuarioAtual quem);

  /** Alguém abriu um anexo deste registro. Quem guarda dado sensível deixa rastro. */
  default void aberto(long registroId) {}
}
