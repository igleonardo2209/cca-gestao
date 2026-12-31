package br.com.cca.gestao.monitoramento.api;

import br.com.cca.gestao.compartilhado.seguranca.Exige;
import br.com.cca.gestao.compartilhado.seguranca.Permissoes;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.monitoramento.aplicacao.Falhas;
import br.com.cca.gestao.monitoramento.dominio.FalhaRegistrada;
import br.com.cca.gestao.monitoramento.dominio.ResumoDasFalhas;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/falhas")
class FalhasController {
  record Solucao(@NotNull @Size(max = 500) String nota) {}

  record Cuidado(@NotNull Boolean emAndamento) {}

  private final Falhas falhas;

  FalhasController(Falhas falhas) {
    this.falhas = falhas;
  }

  @Exige(Permissoes.FALHAS)
  @GetMapping
  List<FalhaRegistrada> todas() {
    return falhas.todas();
  }

  @Exige(Permissoes.FALHAS)
  @GetMapping("/resumo")
  ResumoDasFalhas resumo() {
    return falhas.resumo();
  }

  @Exige(Permissoes.FALHAS)
  @PutMapping("/{id}/andamento")
  FalhaRegistrada cuidar(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @Valid @RequestBody Cuidado c) {
    return falhas.cuidar(id, c.emAndamento(), quem);
  }

  @Exige(Permissoes.FALHAS)
  @PutMapping("/{id}")
  FalhaRegistrada resolver(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @Valid @RequestBody Solucao s) {
    return falhas.resolver(id, s.nota(), quem);
  }
}
