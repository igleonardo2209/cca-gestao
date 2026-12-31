package br.com.cca.gestao.apoio;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpRequest.BodyPublishers;
import java.net.http.HttpResponse;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.Flow;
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
    return mandar(
        metodo,
        rota,
        "application/json",
        texto.isEmpty() ? BodyPublishers.noBody() : BodyPublishers.ofString(texto));
  }

  /** Um arquivo de formulário, como o navegador envia. */
  public Resposta enviar(String rota, String campo, byte[] arquivo) {
    return enviar(rota, campo, "a.xlsx", arquivo);
  }

  public Resposta enviar(String rota, String campo, String nome, byte[] arquivo) {
    return enviar("POST", rota, campo, nome, arquivo);
  }

  public Resposta enviar(String metodo, String rota, String campo, String nome, byte[] arquivo) {
    String inicio =
        "--limite\r\nContent-Disposition: form-data; name=\""
            + campo
            + "\"; filename=\""
            + nome
            + "\"\r\nContent-Type: application/octet-stream\r\n\r\n";
    return mandar(
        metodo,
        rota,
        "multipart/form-data; boundary=limite",
        BodyPublishers.ofByteArrays(
            List.of(inicio.getBytes(), arquivo, "\r\n--limite--\r\n".getBytes())));
  }

  private Resposta mandar(
      String metodo, String rota, String tipo, HttpRequest.BodyPublisher conteudo) {
    var p =
        HttpRequest.newBuilder(URI.create(base + rota))
            .method(metodo, conteudo)
            .header("Content-Type", tipo)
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
          r.statusCode(),
          b.startsWith("{") || b.startsWith("[") ? JSON.readTree(b) : JSON.createObjectNode(),
          r);
    } catch (IOException | InterruptedException e) {
      throw new IllegalStateException(e);
    }
  }

  /** Conteúdo que não é texto. */
  public HttpResponse<byte[]> baixar(String rota) {
    try {
      return HTTP.send(
          HttpRequest.newBuilder(URI.create(base + rota))
              .header("User-Agent", agente)
              .header(
                  "Cookie",
                  cookies.entrySet().stream()
                      .map(c -> c.getKey() + "=" + c.getValue())
                      .collect(Collectors.joining("; ")))
              .build(),
          HttpResponse.BodyHandlers.ofByteArray());
    } catch (IOException | InterruptedException e) {
      throw new IllegalStateException(e);
    }
  }

  /** Um canal que fica aberto: cada linha recebida entra na lista. */
  public CompletableFuture<HttpResponse<Void>> ouvir(String rota, List<String> linhas) {
    return HTTP.sendAsync(
        HttpRequest.newBuilder(URI.create(base + rota))
            .header("User-Agent", agente)
            .header(
                "Cookie",
                cookies.entrySet().stream()
                    .map(c -> c.getKey() + "=" + c.getValue())
                    .collect(Collectors.joining("; ")))
            .build(),
        HttpResponse.BodyHandlers.fromLineSubscriber(
            new Flow.Subscriber<String>() {
              @Override
              public void onSubscribe(Flow.Subscription s) {
                s.request(Long.MAX_VALUE);
              }

              @Override
              public void onNext(String linha) {
                linhas.add(linha);
              }

              @Override
              public void onError(Throwable e) {}

              @Override
              public void onComplete() {}
            }));
  }

  public Resposta get(String rota) {
    return pedir("GET", rota, null);
  }

  public Resposta entrar(String email, String senha) {
    return pedir("POST", "/api/sessao", Map.of("email", email, "senha", senha));
  }
}
