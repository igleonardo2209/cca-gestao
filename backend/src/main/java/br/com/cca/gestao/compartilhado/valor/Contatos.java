package br.com.cca.gestao.compartilhado.valor;

import java.util.Locale;
import java.util.regex.Pattern;

/** Conferência de CPF, telefone e e-mail. Em branco vale: quem exige é o cadastro. */
public final class Contatos {
  private static final Pattern EMAIL = Pattern.compile("[^\\s@]+@[^\\s@]+\\.[^\\s@]+");
  private static final Pattern CNPJ = Pattern.compile("[0-9A-Z]{12}[0-9]{2}");
  private static final Pattern ESPACOS = Pattern.compile("\\s+");

  private Contatos() {}

  public static String digitos(String v) {
    return v.replaceAll("[^0-9]", "");
  }

  public static String nome(String v) {
    return ESPACOS.matcher(v.strip()).replaceAll(" ");
  }

  public static boolean telefoneValido(String v) {
    return v.isEmpty() || v.length() == 10 || v.length() == 11;
  }

  public static boolean emailValido(String v) {
    return v.isEmpty() || EMAIL.matcher(v).matches();
  }

  public static boolean cpfValido(String v) {
    if (v.isEmpty()) return true;
    if (v.length() != 11 || v.chars().distinct().count() == 1) return false;
    return digitoConfere(v, 9) && digitoConfere(v, 10);
  }

  public static String limparCnpj(String v) {
    return v.toUpperCase(Locale.ROOT).replaceAll("[^0-9A-Z]", "");
  }

  /** Aceita o formato novo, com letras. */
  public static boolean cnpjValido(String v) {
    if (v.isEmpty()) return true;
    if (!CNPJ.matcher(v).matches() || v.chars().distinct().count() == 1) return false;
    return digitoDoCnpj(v, 12) && digitoDoCnpj(v, 13);
  }

  private static boolean digitoDoCnpj(String v, int n) {
    int soma = 0;
    for (int i = 0; i < n; i++) soma += (v.charAt(i) - '0') * ((n - 1 - i) % 8 + 2);
    int resto = soma % 11;
    return (resto < 2 ? 0 : 11 - resto) == v.charAt(n) - '0';
  }

  private static boolean digitoConfere(String v, int n) {
    int soma = 0;
    for (int i = 0; i < n; i++) soma += (v.charAt(i) - '0') * (n + 1 - i);
    return soma * 10 % 11 % 10 == v.charAt(n) - '0';
  }
}
