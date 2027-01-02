package br.com.cca.gestao.compartilhado.valor;

/** Trecho de um livro, contando a primeira e a última página. */
public record Paginas(int de, int ate) {
  public static final int MAXIMO = 2000;

  public boolean ate(Integer total) {
    return de >= 1 && ate >= de && ate <= (total == null ? MAXIMO : total);
  }

  public int quantidade() {
    return ate - de + 1;
  }

  @Override
  public String toString() {
    return de + "–" + ate;
  }
}
