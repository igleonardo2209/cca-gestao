package br.com.cca.gestao.acesso.api;

import br.com.cca.gestao.acesso.aplicacao.Entrada;
import br.com.cca.gestao.acesso.aplicacao.SessaoDaPessoa;
import br.com.cca.gestao.compartilhado.seguranca.Aparelho;
import br.com.cca.gestao.compartilhado.seguranca.Autenticado;
import br.com.cca.gestao.compartilhado.seguranca.Publico;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.Map;
import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.web.csrf.CsrfTokenRepository;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@ConditionalOnWebApplication // o código contra pedidos forjados não existe nos comandos
@RequestMapping("/api/sessao")
class SessaoController {
  /** O limite de tamanho evita que uma senha enorme ocupe o servidor. */
  record Credenciais(
      @NotNull @Size(max = 254) String email, @NotNull @Size(max = 128) String senha) {
    @Override
    public String toString() {
      return "Credenciais[…]";
    }
  }

  record Codigo(@NotNull @Size(max = 40) String codigo) {}

  private final Entrada entrada;
  private final Cookies cookies;
  private final CsrfTokenRepository codigos;

  SessaoController(Entrada entrada, Cookies cookies, CsrfTokenRepository codigos) {
    this.codigos = codigos;
    this.entrada = entrada;
    this.cookies = cookies;
  }

  @Publico
  @PostMapping
  Object entrar(
      @Valid @RequestBody Credenciais c, HttpServletRequest pedido, HttpServletResponse resposta) {
    var r = entrada.entrar(c.email(), c.senha(), cookies.ler(pedido), Aparelho.de(pedido));
    gravar(r, pedido, resposta);
    return r.sessao() == null ? Map.of("etapa", "CODIGO") : r.sessao();
  }

  @Publico
  @PostMapping("/codigo")
  SessaoDaPessoa codigo(
      @Valid @RequestBody Codigo c, HttpServletRequest pedido, HttpServletResponse resposta) {
    var r = entrada.entrarComCodigo(cookies.ler(pedido), c.codigo(), Aparelho.de(pedido));
    gravar(r, pedido, resposta);
    return r.sessao();
  }

  /** Quem entra recebe também um código novo contra pedidos forjados. */
  private void gravar(
      Entrada.Resultado r, HttpServletRequest pedido, HttpServletResponse resposta) {
    cookies.gravar(resposta, r.token(), r.naTv());
    codigos.saveToken(codigos.generateToken(pedido), pedido, resposta);
  }

  @Autenticado(comSenhaPendente = true, naTv = true)
  @GetMapping
  SessaoDaPessoa atual(@AuthenticationPrincipal UsuarioAtual quem) {
    return entrada.atual(quem);
  }

  @Autenticado(comSenhaPendente = true, naTv = true)
  @DeleteMapping
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void sair(@AuthenticationPrincipal UsuarioAtual quem, HttpServletResponse resposta) {
    entrada.sair(quem);
    cookies.apagar(resposta);
  }
}
