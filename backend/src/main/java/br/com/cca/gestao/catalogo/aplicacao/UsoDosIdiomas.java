package br.com.cca.gestao.catalogo.aplicacao;

/** Quem usa os idiomas da escola responde aqui antes de um deles sair. */
public interface UsoDosIdiomas {
  /** Há aula acontecendo nele: não pode ser desligado. */
  default boolean idiomaAtivo(long idiomaId) {
    return false;
  }

  /** Alguém o cita: não pode ser apagado. */
  default boolean idiomaCitado(String nome) {
    return false;
  }

  default boolean nivelCitado(long idiomaId, String nivel) {
    return false;
  }
}
