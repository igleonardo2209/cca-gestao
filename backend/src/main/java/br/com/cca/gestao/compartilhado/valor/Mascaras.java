package br.com.cca.gestao.compartilhado.valor;

/** Números já conferidos, do jeito que se escreve no papel. Em branco continua em branco. */
public final class Mascaras {
  private Mascaras() {}

  public static String cnpj(String v) {
    return v.replaceFirst("^(.{2})(.{3})(.{3})(.{4})(.{2})$", "$1.$2.$3/$4-$5");
  }

  public static String cep(String v) {
    return v.replaceFirst("^(.{5})(.{3})$", "$1-$2");
  }

  public static String telefone(String v) {
    return v.replaceFirst("^(.{2})(.{4,5})(.{4})$", "($1) $2-$3");
  }
}
