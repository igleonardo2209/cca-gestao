package br.com.cca.gestao.acesso.api;

import br.com.cca.gestao.acesso.infra.Sessoes;
import br.com.cca.gestao.compartilhado.erro.Problema;
import br.com.cca.gestao.compartilhado.seguranca.Aparelho;
import br.com.cca.gestao.compartilhado.seguranca.LimiteDePedidos;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import java.util.Optional;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

/** Reconhece quem faz o pedido e segura o excesso de pedidos. */
class SessaoFiltro extends OncePerRequestFilter {
  /** O sino pergunta sozinho de tempos em tempos: isso não é uso. */
  private static final String SINO = "/api/notificacoes";

  private final Sessoes sessoes;
  private final Cookies cookies;
  private final LimiteDePedidos porRede;
  private final LimiteDePedidos porPessoa;

  SessaoFiltro(
      Sessoes sessoes, Cookies cookies, LimiteDePedidos porRede, LimiteDePedidos porPessoa) {
    this.sessoes = sessoes;
    this.cookies = cookies;
    this.porRede = porRede;
    this.porPessoa = porPessoa;
  }

  @Override
  protected void doFilterInternal(
      HttpServletRequest pedido, HttpServletResponse resposta, FilterChain cadeia)
      throws ServletException, IOException {
    if (!porRede.aceita(Aparelho.rede(pedido.getRemoteAddr()))) {
      Problema.escrever(resposta, 429, "muitas_tentativas");
      return;
    }
    String token = cookies.ler(pedido);
    if (token != null) {
      boolean uso = !("GET".equals(pedido.getMethod()) && pedido.getRequestURI().startsWith(SINO));
      Optional<UsuarioAtual> quem = sessoes.reconhecer(token, Aparelho.de(pedido), uso);
      if (quem.isPresent() && !porPessoa.aceita(String.valueOf(quem.get().id()))) {
        Problema.escrever(resposta, 429, "muitas_tentativas");
        return;
      }
      quem.ifPresent(u ->
          SecurityContextHolder.getContext()
              .setAuthentication(
                  UsernamePasswordAuthenticationToken.authenticated(u, null, List.of())));
    }
    cadeia.doFilter(pedido, resposta);
  }
}
