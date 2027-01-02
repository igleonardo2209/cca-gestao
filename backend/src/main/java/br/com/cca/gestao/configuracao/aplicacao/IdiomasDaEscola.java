package br.com.cca.gestao.configuracao.aplicacao;

import java.util.List;

/** Quem cuida dos idiomas responde por eles nas configurações. */
public interface IdiomasDaEscola {
  record Ensinado(String nome, List<String> niveis, boolean ativo) {}

  /** Inclusive os que a escola deixou de ensinar. */
  List<Ensinado> todos();

  /**
   * Troca a lista inteira, na ordem recebida. Recusa tirar o que está em uso.
   *
   * @return o que mudou, para o histórico
   */
  List<Mudanca> gravar(List<Ensinado> novos);
}
