package br.com.cca.gestao.equipe.aplicacao;

import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import java.util.List;

/** Outros módulos podem recusar uma mudança na ficha: a equipe não os conhece. */
public interface GuardaDaEquipe {
  /**
   * @param saiu a pessoa estava ativa e vai deixar de estar
   * @param idiomas os que o professor passa a dar
   */
  record Mudanca(long colaboradorId, boolean professor, boolean ativo, boolean saiu, List<String> idiomas) {}

  void conferir(Mudanca m, UsuarioAtual quem);
}
