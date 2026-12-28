package br.com.cca.gestao.compartilhado.seguranca;

import jakarta.servlet.http.HttpServletRequest;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/** De onde vem o pedido: "Safari · iPhone" e o endereço de rede. */
public record Aparelho(String nome, String ip) {
  private static final Map<String, String> PROGRAMAS = new LinkedHashMap<>();
  private static final Map<String, String> SISTEMAS = new LinkedHashMap<>();

  static {
    PROGRAMAS.put("Edg", "Edge");
    PROGRAMAS.put("Firefox", "Firefox");
    PROGRAMAS.put("FxiOS", "Firefox");
    PROGRAMAS.put("Chrome", "Chrome");
    PROGRAMAS.put("CriOS", "Chrome");
    PROGRAMAS.put("Safari", "Safari");
    for (String s : new String[] {"iPhone", "iPad", "Android", "Mac", "Windows", "Linux"})
      SISTEMAS.put(s, s);
  }

  public static Aparelho de(HttpServletRequest pedido) {
    return new Aparelho(nomear(pedido.getHeader("User-Agent")), pedido.getRemoteAddr());
  }

  /** Só nomes conhecidos: o texto que o navegador envia nunca é guardado. */
  static String nomear(String agente) {
    String ua = agente == null ? "" : agente;
    String nome =
        Stream.of(PROGRAMAS, SISTEMAS)
            .flatMap(m -> m.entrySet().stream().filter(e -> ua.contains(e.getKey())).limit(1))
            .map(Map.Entry::getValue)
            .collect(Collectors.joining(" · "));
    return nome.isEmpty() ? "Navegador" : nome;
  }
}
