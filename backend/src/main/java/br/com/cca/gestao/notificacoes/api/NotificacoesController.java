package br.com.cca.gestao.notificacoes.api;

import br.com.cca.gestao.compartilhado.avisos.Aviso;
import br.com.cca.gestao.compartilhado.seguranca.Autenticado;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.notificacoes.aplicacao.Central;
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

/** Cada um só alcança as próprias: não há permissão a exigir. */
@RestController
@RequestMapping("/api/notificacoes")
class NotificacoesController {
  record Marca(@NotNull Boolean lida) {}

  record Escolha(@NotNull @Size(max = 20) List<Aviso.@NotNull Tipo> desligados) {}

  private final Central central;

  NotificacoesController(Central central) {
    this.central = central;
  }

  @Autenticado
  @GetMapping
  Central.Vista consultar(@AuthenticationPrincipal UsuarioAtual quem) {
    return central.consultar(quem);
  }

  @Autenticado
  @PostMapping("/lidas")
  Central.Vista marcarTodas(@AuthenticationPrincipal UsuarioAtual quem) {
    return central.marcarTodas(quem);
  }

  @Autenticado
  @PutMapping("/preferencias")
  Central.Vista desligar(
      @AuthenticationPrincipal UsuarioAtual quem, @Valid @RequestBody Escolha e) {
    return central.desligar(e.desligados, quem);
  }

  @Autenticado
  @PutMapping("/{id}")
  Central.Vista marcar(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @Valid @RequestBody Marca m) {
    return central.marcar(id, m.lida, quem);
  }
}
