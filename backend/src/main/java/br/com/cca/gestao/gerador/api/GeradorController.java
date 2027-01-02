package br.com.cca.gestao.gerador.api;

import br.com.cca.gestao.compartilhado.seguranca.Exige;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.gerador.aplicacao.Gerador;
import br.com.cca.gestao.gerador.dominio.Material;
import br.com.cca.gestao.gerador.dominio.PedidoDeLivro;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/gerador")
class GeradorController {
  private static final String VER = "gerador:ver";
  private static final String EDITAR = "gerador:editar";

  record NovoMaterial(
      @NotBlank @Size(max = 60) String nome,
      @NotNull @Size(max = 8) String quantidade,
      @NotNull @Size(max = 40) String professor) {
    Material.Dados valor() {
      return new Material.Dados(nome.trim(), quantidade.trim(), professor.trim());
    }
  }

  record Pedido(
      @NotNull Long alunoId,
      @NotNull Long livroId,
      @NotNull String chegada,
      @NotNull String entrega) {
    PedidoDeLivro.Dados valor() {
      return new PedidoDeLivro.Dados(alunoId, livroId, Datas.ler(chegada), Datas.ler(entrega));
    }
  }

  private final Gerador gerador;

  GeradorController(Gerador gerador) {
    this.gerador = gerador;
  }

  @Exige(VER)
  @GetMapping
  Gerador.Painel ver(@AuthenticationPrincipal UsuarioAtual quem) {
    return gerador.ver(quem);
  }

  @Exige(EDITAR)
  @PostMapping("/materiais")
  Gerador.Painel pedirMaterial(
      @AuthenticationPrincipal UsuarioAtual quem, @Valid @RequestBody NovoMaterial m) {
    return gerador.pedirMaterial(m.valor(), quem);
  }

  @Exige(EDITAR)
  @DeleteMapping("/materiais/{id}")
  Gerador.Painel apagarMaterial(@AuthenticationPrincipal UsuarioAtual quem, @PathVariable long id) {
    return gerador.apagarMaterial(id, quem);
  }

  @Exige(EDITAR)
  @PostMapping("/livros")
  Gerador.Painel pedirLivro(
      @AuthenticationPrincipal UsuarioAtual quem, @Valid @RequestBody Pedido p) {
    return gerador.pedirLivro(p.valor(), quem);
  }

  @Exige(EDITAR)
  @PutMapping("/livros/{id}")
  Gerador.Painel mudarPedido(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @Valid @RequestBody Pedido p) {
    return gerador.mudarPedido(id, p.valor(), quem);
  }

  @Exige(EDITAR)
  @DeleteMapping("/livros/{id}")
  Gerador.Painel apagarPedido(@AuthenticationPrincipal UsuarioAtual quem, @PathVariable long id) {
    return gerador.apagarPedido(id, quem);
  }
}
