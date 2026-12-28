package br.com.cca.gestao.compartilhado.erro;

import com.fasterxml.jackson.annotation.JsonInclude;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import org.slf4j.MDC;
import tools.jackson.databind.json.JsonMapper;

/** Corpo de erro (Problem Details, RFC 9457). */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record Problema(int status, String codigo, Map<String, Object> dados, String correlacao) {
  public static final String TIPO = "application/problem+json";
  public static final String CORRELACAO = "correlacao";
  private static final JsonMapper JSON = new JsonMapper();

  public static Problema de(int status, String codigo, Map<String, Object> dados) {
    return new Problema(status, codigo, dados, MDC.get(CORRELACAO));
  }

  /** Para os filtros, que respondem antes de o Spring MVC entrar em cena. */
  public static void escrever(HttpServletResponse r, int status, String codigo) throws IOException {
    r.setStatus(status);
    r.setContentType(TIPO);
    r.setCharacterEncoding(StandardCharsets.UTF_8);
    r.getWriter().write(JSON.writeValueAsString(de(status, codigo, null)));
  }
}
