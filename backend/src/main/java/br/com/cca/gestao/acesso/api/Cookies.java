package br.com.cca.gestao.acesso.api;

import br.com.cca.gestao.acesso.infra.Sessoes;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.time.Duration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

/** O cookie da sessão não é lido por código da página, só viaja cifrado e só para este endereço. */
@Component
class Cookies {
  private final boolean seguro;
  private final String nome;

  Cookies(@Value("${cca.cookie-seguro}") boolean seguro) {
    this.seguro = seguro;
    // O prefixo faz o navegador recusar o cookie se ele não for seguro e exclusivo deste site.
    this.nome = seguro ? "__Host-cca" : "cca";
  }

  String ler(HttpServletRequest pedido) {
    if (pedido.getCookies() != null)
      for (Cookie c : pedido.getCookies()) if (c.getName().equals(nome)) return c.getValue();
    return null;
  }

  void gravar(HttpServletResponse resposta, String token) {
    gravar(resposta, token, false);
  }

  /**
   * Sem validade: some ao fechar o navegador. O prazo de verdade é do servidor. O da TV fica, para
   * ela voltar sozinha depois de desligada.
   */
  void gravar(HttpServletResponse resposta, String token, boolean naTv) {
    var c = montar(token);
    if (naTv) c.maxAge(Sessoes.MAXIMO_TV);
    resposta.addHeader(HttpHeaders.SET_COOKIE, c.build().toString());
  }

  void apagar(HttpServletResponse resposta) {
    resposta.addHeader(HttpHeaders.SET_COOKIE, montar("").maxAge(Duration.ZERO).build().toString());
  }

  private ResponseCookie.ResponseCookieBuilder montar(String valor) {
    return ResponseCookie.from(nome, valor).httpOnly(true).secure(seguro).sameSite("Lax").path("/");
  }
}
