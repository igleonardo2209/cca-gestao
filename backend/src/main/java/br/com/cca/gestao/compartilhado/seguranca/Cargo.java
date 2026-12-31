package br.com.cca.gestao.compartilhado.seguranca;

public enum Cargo {
  DIRECAO,
  /** Quem cuida do sistema. Alcança tudo, como a direção (D128). */
  ADMINISTRADOR,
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

  /** Vê e altera tudo, sem depender das permissões gravadas. */
  public boolean total() {
    return this == DIRECAO || this == ADMINISTRADOR;
  }

  /** Os cargos que se ajustam. Os de acesso total têm tudo, e a TV só tem a tela dela. */
  public boolean editavel() {
    return !total() && this != PAINEL;
  }
}
