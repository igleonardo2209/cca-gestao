package br.com.cca.gestao.backups.api;

import br.com.cca.gestao.backups.aplicacao.Backups;
import br.com.cca.gestao.backups.aplicacao.Restauracoes;
import br.com.cca.gestao.compartilhado.seguranca.Exige;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/backups")
class BackupsController {
  private static final String VER = "seguranca:ver";

  record Pedido(
      @NotNull @Size(max = 500) String motivo,
      @NotNull @Size(max = 200) String senha,
      @NotNull @Size(max = 20) String palavra) {
    @Override
    public String toString() {
      return "Pedido[…]";
    }
  }

  private final Backups backups;
  private final Restauracoes restauracoes;

  BackupsController(Backups backups, Restauracoes restauracoes) {
    this.backups = backups;
    this.restauracoes = restauracoes;
  }

  @Exige(VER)
  @GetMapping
  Backups.Painel painel() {
    return backups.painel();
  }

  @Exige(VER)
  @PostMapping
  Backups.Painel fazer() {
    return backups.fazerAgora();
  }

  @Exige(VER)
  @PostMapping("/{id}/restauracao")
  Backups.Painel pedir(
      @PathVariable long id,
      @AuthenticationPrincipal UsuarioAtual quem,
      @Valid @RequestBody Pedido p) {
    restauracoes.pedir(id, p.motivo(), p.senha(), p.palavra(), quem);
    return backups.painel();
  }

  @Exige(VER)
  @DeleteMapping("/restauracoes/{id}")
  Backups.Painel cancelar(@PathVariable long id) {
    restauracoes.cancelar(id);
    return backups.painel();
  }
}
