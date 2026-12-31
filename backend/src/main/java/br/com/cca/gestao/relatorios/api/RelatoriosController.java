package br.com.cca.gestao.relatorios.api;

import br.com.cca.gestao.compartilhado.seguranca.Exige;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.relatorios.aplicacao.Filtros;
import br.com.cca.gestao.relatorios.aplicacao.Relatorios;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/relatorios")
class RelatoriosController {
  private static final String VER = "relatorios:ver";

  private final Relatorios relatorios;

  RelatoriosController(Relatorios relatorios) {
    this.relatorios = relatorios;
  }

  @Exige(VER)
  @GetMapping
  Relatorios.Opcoes opcoes(@AuthenticationPrincipal UsuarioAtual quem) {
    return relatorios.opcoes(quem);
  }

  /** POST só por causa do filtro com o nome do aluno: endereços ficam em registros. */
  @Exige(VER)
  @PostMapping("/{id}")
  Relatorios.Relatorio gerar(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable String id,
      @Valid @RequestBody Filtros f) {
    return relatorios.gerar(id, f, quem);
  }
}
