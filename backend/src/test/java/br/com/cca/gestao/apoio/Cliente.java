package br.com.cca.gestao.apoio;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpRequest.BodyPublishers;
import java.net.http.HttpResponse;
import java.util.HashMap;
import java.util.Map;
import java.util.stream.Collectors;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Um navegador: guarda cookies e devolve o código contra pedidos forjados, como o Angular faz. */
public class Cliente {
  public static final JsonMapper JSON = new JsonMapper();
  private static final HttpClient HTTP = HttpClient.newHttpClient();

  public record Resposta(int status, JsonNode corpo, HttpResponse<String> http) {
    public String codigo() {
      return corpo.path("codigo").asString();
    }
  }

  private final String base;
  private final String agente;
  public final Map<String, String> cookies = new HashMap<>();
  public boolean mandarCsrf = true;

  public Cliente(int porta, String agente) {
    this.base = "http://localhost:" + porta;
    this.agente = agente;
    pedir("GET", "/api/sessao", null);
  }

  public Resposta pedir(String metodo, String rota, Object corpo) {
    String texto =
        corpo == null ? "" : corpo instanceof String s ? s : JSON.writeValueAsString(corpo);
    var p =
        HttpRequest.newBuilder(URI.create(base + rota))
            .method(
                metodo, texto.isEmpty() ? BodyPublishers.noBody() : BodyPublishers.ofString(texto))
            .header("Content-Type", "application/json")
            .header("User-Agent", agente);
    if (!cookies.isEmpty())
      p.header(
          "Cookie",
          cookies.entrySet().stream()
              .map(c -> c.getKey() + "=" + c.getValue())
              .collect(Collectors.joining("; ")));
    if (mandarCsrf && cookies.containsKey("XSRF-TOKEN"))
      p.header("X-XSRF-TOKEN", cookies.get("XSRF-TOKEN"));
    try {
      var r = HTTP.send(p.build(), HttpResponse.BodyHandlers.ofString());
      for (String c : r.headers().allValues("Set-Cookie")) {
        String[] par = c.split(";", 2)[0].split("=", 2);
        if (par[1].isEmpty()) cookies.remove(par[0]);
        else cookies.put(par[0], par[1]);
      }
      String b = r.body();
      return new Resposta(
          r.statusCode(), b.isEmpty() ? JSON.createObjectNode() : JSON.readTree(b), r);
    } catch (IOException | InterruptedException e) {
      throw new IllegalStateException(e);
    }
  }

  public Resposta get(String rota) {
    return pedir("GET", rota, null);
  }

  public Resposta entrar(String email, String senha) {
    return pedir("POST", "/api/sessao", Map.of("email", email, "senha", senha));
  }
}
