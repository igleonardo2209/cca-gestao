package br.com.cca.gestao.compartilhado.avisos;

import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import java.util.List;
import java.util.Set;

/** Avisos que dependem do dia ou de uma conta, e não de alguém agir. Cada módulo tem os seus. */
public interface AvisosDoDia {
  /**
   * @param ja chaves de tudo o que a pessoa já recebeu
   * @return só o que falta avisar
   */
  List<Aviso> novos(UsuarioAtual quem, Set<String> ja);

  /** Conta pesada: em vez de a cada consulta da central, só de tempos em tempos. */
  default boolean pesado() {
    return false;
  }
}
