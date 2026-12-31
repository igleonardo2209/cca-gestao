package br.com.cca.gestao.equipe.api;

import br.com.cca.gestao.arquivos.aplicacao.Fotos;
import br.com.cca.gestao.compartilhado.seguranca.Autenticado;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.equipe.aplicacao.FotosDaEquipe;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Basta ter entrado: a troca da foto de outra pessoa é conferida pelo cadastro dela. */
@RestController
@RequestMapping("/api/fotos/equipe/{id}")
class FotosController {
  record Foto(@NotNull @Size(max = Fotos.MAX_TEXTO) String imagem) {
    @Override
    public String toString() {
      return "Foto[…]";
    }
  }

  private final FotosDaEquipe fotos;

  FotosController(FotosDaEquipe fotos) {
    this.fotos = fotos;
  }

  @Autenticado
  @GetMapping(produces = MediaType.IMAGE_JPEG_VALUE)
  byte[] ver(@PathVariable long id) {
    return fotos.ver(id);
  }

  @Autenticado
  @PutMapping
  Fotos.Versao trocar(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @Valid @RequestBody Foto f) {
    return fotos.trocar(id, f.imagem(), quem);
  }

  @Autenticado
  @DeleteMapping
  Fotos.Versao remover(@AuthenticationPrincipal UsuarioAtual quem, @PathVariable long id) {
    return fotos.remover(id, quem);
  }
}
