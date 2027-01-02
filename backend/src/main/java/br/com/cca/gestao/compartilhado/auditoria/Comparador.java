package br.com.cca.gestao.compartilhado.auditoria;

import java.lang.reflect.Field;
import java.util.Collection;
import java.util.Objects;
import java.util.stream.Collectors;

/** Decide o que da mudança de um campo pode ficar escrito. */
final class Comparador {
  private static final int MAIOR = 120;

  private Comparador() {}

  /** {@code null} quando o campo não mudou ou não se audita. */
  static CampoAuditado comparar(Field campo, Object de, Object para) {
    if (campo.isAnnotationPresent(ForaDaAuditoria.class) || Objects.deepEquals(de, para))
      return null;
    Sigiloso sigiloso = campo.getAnnotation(Sigiloso.class);
    if (sigiloso != null)
      return oculto(sigiloso.value().isEmpty() ? campo.getName() : sigiloso.value());
    if (de instanceof Collection<?> || para instanceof Collection<?>)
      // Só o que saiu e o que entrou; a lista inteira esconderia a mudança.
      return new CampoAuditado(campo.getName(), faltam(de, para), faltam(para, de), null);
    Mascarado mascara = campo.getAnnotation(Mascarado.class);
    Object x = valor(mascara, de);
    Object y = valor(mascara, para);
    if (String.valueOf(x).length() > MAIOR || String.valueOf(y).length() > MAIOR)
      return oculto(campo.getName());
    return new CampoAuditado(campo.getName(), x, y, null);
  }

  private static CampoAuditado oculto(String campo) {
    return new CampoAuditado(campo, null, null, true);
  }

  private static String faltam(Object origem, Object destino) {
    if (!(origem instanceof Collection<?> c)) return null;
    Collection<?> outra = destino instanceof Collection<?> d ? d : java.util.List.of();
    String s =
        c.stream()
            .filter(v -> !outra.contains(v))
            .map(String::valueOf)
            .collect(Collectors.joining(", "));
    return s.isEmpty() ? null : s;
  }

  private static Object valor(Mascarado mascara, Object v) {
    if (v == null || "".equals(v)) return null;
    if (mascara != null) return mascarar(mascara.value(), v.toString());
    return v instanceof Number || v instanceof Boolean ? v : v.toString();
  }

  static String mascarar(Mascarado.Tipo tipo, String v) {
    String fim = v.substring(Math.max(0, v.length() - 2));
    return switch (tipo) {
      case CPF -> "•••.•••.•••-" + fim;
      case TELEFONE -> "••••-••" + fim;
      case EMAIL ->
          v.indexOf('@') < 1 ? "•••" : v.charAt(0) + "•••" + v.substring(v.lastIndexOf('@'));
    };
  }
}
