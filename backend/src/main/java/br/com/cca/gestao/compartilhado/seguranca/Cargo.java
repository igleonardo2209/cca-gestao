package br.com.cca.gestao.compartilhado.seguranca;

public enum Cargo {
  DIRECAO,
  COORDENACAO,
  /** Coordenação que também dá aula (D75). */
  COORDENACAO_PROFESSOR,
  SECRETARIA,
  PROFESSOR,
  /** A TV da recepção: não é de ninguém e só alcança a tela dela (D71). */
  PAINEL;

  /** Quem dá aula precisa da ficha de professor: é ela que liga a pessoa às turmas. */
  public boolean daAula() {
    return this == PROFESSOR || this == COORDENACAO_PROFESSOR;
  }

  /** O que a direção pode mudar. A direção tem tudo, e a TV só tem a tela dela. */
  public boolean editavel() {
    return this != DIRECAO && this != PAINEL;
  }
}
