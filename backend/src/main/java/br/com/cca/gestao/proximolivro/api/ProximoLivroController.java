package br.com.cca.gestao.proximolivro.api;

import br.com.cca.gestao.compartilhado.seguranca.Exige;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.gerador.aplicacao.ComprasDeLivros.Enviado;
import br.com.cca.gestao.proximolivro.aplicacao.ProximosLivros;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Só a secretaria, a direção e o administrador: aqui há valor e forma de pagamento. */
@RestController
@RequestMapping("/api/proximo-livro")
class ProximoLivroController {
  private static final String EDITAR = "matriculas:editar";

  /**
   * @param valor em centavos
   */
  record Pagamento(
      @NotNull Integer valor,
      @NotNull @Size(max = 200) String pagador,
      @NotNull @Size(max = 20) String forma,
      @NotNull @Size(max = 10) String data) {
    Enviado enviado() {
      return new Enviado(valor, pagador, forma, data);
    }
  }

  record Pedido(
      @NotNull Long alunoId, @NotNull Long livroId, @NotNull @Valid Pagamento pagamento) {}

  record Correcao(@NotNull Long livroId, @NotNull @Valid Pagamento pagamento) {}

  private final ProximosLivros livros;

  ProximoLivroController(ProximosLivros livros) {
    this.livros = livros;
  }

  @Exige(EDITAR)
  @GetMapping
  ProximosLivros.Painel painel(@AuthenticationPrincipal UsuarioAtual quem) {
    return livros.painel(quem);
  }

  @Exige(EDITAR)
  @GetMapping("/livros")
  List<ProximosLivros.Escolha> escolhas() {
    return livros.escolhas();
  }

  @Exige(EDITAR)
  @GetMapping("/aluno/{id}")
  List<ProximosLivros.Linha> doAluno(
      @AuthenticationPrincipal UsuarioAtual quem, @PathVariable long id) {
    return livros.doAluno(id, quem);
  }

  @Exige(EDITAR)
  @PostMapping
  ProximosLivros.Painel solicitar(
      @AuthenticationPrincipal UsuarioAtual quem, @Valid @RequestBody Pedido p) {
    return livros.solicitar(p.alunoId, p.livroId, p.pagamento.enviado(), quem);
  }

  @Exige(EDITAR)
  @PutMapping("/{id}")
  ProximosLivros.Painel corrigir(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @Valid @RequestBody Correcao c) {
    return livros.corrigir(id, c.livroId, c.pagamento.enviado(), quem);
  }

  @Exige(EDITAR)
  @DeleteMapping("/{id}")
  ProximosLivros.Painel desfazer(
      @AuthenticationPrincipal UsuarioAtual quem, @PathVariable long id) {
    return livros.desfazer(id, quem);
  }
}
