package br.com.cca.gestao.frequencia.dominio;

public record Paginas(int de, int ate) {
  public static final int MAXIMO = 2000;

  public boolean ate(Integer total) {
    return de >= 1 && ate >= de && ate <= (total == null ? MAXIMO : total);
  }

  @Override
  public String toString() {
    return de + "–" + ate;
  }
}
