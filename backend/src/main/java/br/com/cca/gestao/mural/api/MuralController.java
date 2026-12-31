package br.com.cca.gestao.mural.api;

import br.com.cca.gestao.compartilhado.seguranca.Exige;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.mural.aplicacao.Mural;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
class MuralController {
  private final Mural mural;

  MuralController(Mural mural) {
    this.mural = mural;
  }

  @Exige("mural:ver")
  @GetMapping("/api/mural")
  Mural.Pagina mural(@AuthenticationPrincipal UsuarioAtual quem) {
    return mural.montar(quem);
  }
}
