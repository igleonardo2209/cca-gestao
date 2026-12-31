package br.com.cca.gestao.busca.api;

import br.com.cca.gestao.busca.aplicacao.Busca;
import br.com.cca.gestao.compartilhado.seguranca.Exige;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
class BuscaController {
  record Pedido(@NotNull @Size(max = 100) String termo) {}

  private final Busca busca;

  BuscaController(Busca busca) {
    this.busca = busca;
  }

  /** POST só porque o termo costuma ser nome de aluno: endereços ficam em registros. */
  @Exige("dashboard:ver")
  @PostMapping("/api/busca")
  List<Busca.Grupo> buscar(
      @AuthenticationPrincipal UsuarioAtual quem, @Valid @RequestBody Pedido p) {
    return busca.procurar(p.termo, quem);
  }
}
