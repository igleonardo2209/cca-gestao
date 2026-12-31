package br.com.cca.gestao.frequencia.aplicacao;

import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import java.util.List;

/** Os encontros que aparecem com as aulas do professor. Implementada pelo Conversation Club. */
public interface EncontrosDoProfessor {
  /** Um encontro, como a tela dele o mostra. */
  interface DoDia {}

  /**
   * De hoje em diante, e os dos últimos dias que ficaram sem presença.
   *
   * @param hora de agora, como {@code 18:30}
   */
  List<? extends DoDia> de(UsuarioAtual quem, String hora, int dias);
}
