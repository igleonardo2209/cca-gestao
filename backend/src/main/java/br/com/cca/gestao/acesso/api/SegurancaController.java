package br.com.cca.gestao.acesso.api;

import br.com.cca.gestao.acesso.aplicacao.PainelSeguranca;
import br.com.cca.gestao.compartilhado.seguranca.Exige;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/seguranca")
class SegurancaController {
  private static final String VER = "seguranca:ver";

  record Conclusao(@NotBlank @Size(max = 500) String conclusao) {}

  private final PainelSeguranca painel;

  SegurancaController(PainelSeguranca painel) {
    this.painel = painel;
  }

  @Exige(VER)
  @GetMapping
  PainelSeguranca.Painel painel(@AuthenticationPrincipal UsuarioAtual quem) {
    return painel.painel(quem);
  }

  @Exige(VER)
  @PutMapping("/alertas/{id}")
  Object tratar(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @Valid @RequestBody Conclusao c) {
    return painel.tratar(id, c.conclusao(), quem);
  }

  @Exige(VER)
  @GetMapping("/acessos")
  List<?> acessos() {
    return painel.acessos();
  }

  @Exige(VER)
  @GetMapping("/auditoria")
  List<?> auditoria() {
    return painel.auditoria();
  }

  @Exige(VER)
  @GetMapping("/sessoes")
  List<?> sessoes(@AuthenticationPrincipal UsuarioAtual quem) {
    return painel.sessoes(quem);
  }

  @Exige(VER)
  @DeleteMapping("/sessoes/{id}")
  List<?> encerrar(@AuthenticationPrincipal UsuarioAtual quem, @PathVariable long id) {
    return painel.encerrar(id, quem);
  }
}
