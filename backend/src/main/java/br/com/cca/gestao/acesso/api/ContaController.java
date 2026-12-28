package br.com.cca.gestao.acesso.api;

import br.com.cca.gestao.acesso.aplicacao.MinhaConta;
import br.com.cca.gestao.acesso.dominio.Preferencias;
import br.com.cca.gestao.compartilhado.seguranca.Autenticado;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/conta")
class ContaController {
  record Troca(@NotNull @Size(max = 128) String atual, @NotNull @Size(max = 128) String nova) {
    @Override
    public String toString() {
      return "Troca[…]";
    }
  }

  record Senha(@NotNull @Size(max = 128) String senha) {
    @Override
    public String toString() {
      return "Senha[…]";
    }
  }

  record Codigo(@NotNull @Size(max = 40) String codigo) {}

  private final MinhaConta conta;
  private final Cookies cookies;

  ContaController(MinhaConta conta, Cookies cookies) {
    this.conta = conta;
    this.cookies = cookies;
  }

  @Autenticado(comSenhaPendente = true)
  @PutMapping("/preferencias")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void preferencias(
      @AuthenticationPrincipal UsuarioAtual quem, @Valid @RequestBody Preferencias p) {
    conta.preferir(quem, p);
  }

  @Autenticado(comSenhaPendente = true)
  @PutMapping("/senha")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void senha(
      @AuthenticationPrincipal UsuarioAtual quem,
      @Valid @RequestBody Troca t,
      HttpServletResponse resposta) {
    cookies.gravar(resposta, conta.trocarSenha(quem, t.atual(), t.nova()));
  }

  @Autenticado
  @GetMapping("/seguranca")
  MinhaConta.Seguranca seguranca(@AuthenticationPrincipal UsuarioAtual quem) {
    return conta.seguranca(quem);
  }

  @Autenticado
  @PostMapping("/dois-fatores")
  MinhaConta.Chave preparar(
      @AuthenticationPrincipal UsuarioAtual quem, @Valid @RequestBody Senha s) {
    return conta.prepararDoisFatores(quem, s.senha());
  }

  @Autenticado
  @PutMapping("/dois-fatores")
  MinhaConta.Reservas ligar(
      @AuthenticationPrincipal UsuarioAtual quem, @Valid @RequestBody Codigo c) {
    return conta.ligarDoisFatores(quem, c.codigo());
  }

  @Autenticado
  @PostMapping("/dois-fatores/desligar")
  MinhaConta.Seguranca desligar(
      @AuthenticationPrincipal UsuarioAtual quem, @Valid @RequestBody Senha s) {
    conta.desligarDoisFatores(quem, s.senha());
    return conta.seguranca(quem);
  }

  @Autenticado
  @DeleteMapping("/sessoes")
  MinhaConta.Seguranca encerrarOutras(@AuthenticationPrincipal UsuarioAtual quem) {
    conta.encerrarOutras(quem);
    return conta.seguranca(quem);
  }

  @Autenticado
  @DeleteMapping("/sessoes/{id}")
  MinhaConta.Seguranca encerrar(@AuthenticationPrincipal UsuarioAtual quem, @PathVariable long id) {
    conta.encerrarSessao(quem, id);
    return conta.seguranca(quem);
  }
}
