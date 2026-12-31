package br.com.cca.gestao.lgpd.api;

import br.com.cca.gestao.compartilhado.privacidade.Secao;
import br.com.cca.gestao.compartilhado.privacidade.Titular;
import br.com.cca.gestao.compartilhado.seguranca.Exige;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.lgpd.aplicacao.Lgpd;
import br.com.cca.gestao.lgpd.dominio.PedidoLgpd;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/lgpd")
class LgpdController {
  private static final String VER = "seguranca:ver";

  record Dono(@NotNull Titular.Tipo tipo, @NotNull Long id) {}

  record Novo(
      @NotNull PedidoLgpd.Tipo tipo,
      @NotNull @Valid Dono titular,
      @NotNull @Size(max = 120) String solicitante,
      @NotNull @Size(max = 1000) String detalhe) {
    @Override
    public String toString() {
      return "Novo[…]";
    }
  }

  record Conclusao(
      @NotNull PedidoLgpd.Situacao situacao, @NotNull @Size(max = 1000) String resposta) {}

  record Confirmacao(
      @NotNull Titular.Tipo tipo,
      @NotNull Long id,
      @NotNull @Size(max = 200) String senha,
      @NotNull @Size(max = 20) String palavra) {
    @Override
    public String toString() {
      return "Confirmacao[…]";
    }
  }

  private final Lgpd lgpd;

  LgpdController(Lgpd lgpd) {
    this.lgpd = lgpd;
  }

  @Exige(VER)
  @GetMapping
  Lgpd.Painel painel() {
    return lgpd.painel();
  }

  @Exige(VER)
  @GetMapping("/titulares")
  List<Titular> titulares() {
    return lgpd.titulares();
  }

  @Exige(VER)
  @PostMapping("/pedidos")
  Lgpd.Pedido registrar(@AuthenticationPrincipal UsuarioAtual quem, @Valid @RequestBody Novo n) {
    return lgpd.registrar(
        n.tipo(), n.titular().tipo(), n.titular().id(), n.solicitante(), n.detalhe(), quem);
  }

  @Exige(VER)
  @GetMapping("/pedidos/{id}")
  Lgpd.Pedido pedido(@PathVariable long id) {
    return lgpd.pedido(id);
  }

  @Exige(VER)
  @PutMapping("/pedidos/{id}")
  Lgpd.Pedido concluir(@PathVariable long id, @Valid @RequestBody Conclusao c) {
    return lgpd.concluir(id, c.situacao(), c.resposta());
  }

  @Exige(VER)
  @PostMapping("/exportacao")
  List<Secao> exportar(@Valid @RequestBody Dono d) {
    return lgpd.exportar(d.tipo(), d.id());
  }

  @Exige(VER)
  @PostMapping("/anonimizacao")
  Titular anonimizar(
      @AuthenticationPrincipal UsuarioAtual quem, @Valid @RequestBody Confirmacao c) {
    return lgpd.anonimizar(c.tipo(), c.id(), c.senha(), c.palavra(), quem);
  }
}
