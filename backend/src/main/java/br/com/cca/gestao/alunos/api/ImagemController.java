package br.com.cca.gestao.alunos.api;

import br.com.cca.gestao.alunos.aplicacao.ImagemDosAlunos;
import br.com.cca.gestao.arquivos.aplicacao.Fotos;
import br.com.cca.gestao.compartilhado.seguranca.Exige;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
class ImagemController {
  private static final String EDITAR = "alunos:editar";
  private static final String FOTO = "/api/fotos/alunos/{id}";
  private static final String AUTORIZACAO = "/api/alunos/{id}/imagem";

  record Foto(@NotNull @Size(max = Fotos.MAX_TEXTO) String imagem) {
    @Override
    public String toString() {
      return "Foto[…]";
    }
  }

  record Autorizacao(Long responsavelId, @NotNull String data) {}

  private final ImagemDosAlunos imagem;

  ImagemController(ImagemDosAlunos imagem) {
    this.imagem = imagem;
  }

  @Exige("alunos:ver")
  @GetMapping(value = FOTO, produces = MediaType.IMAGE_JPEG_VALUE)
  byte[] foto(@AuthenticationPrincipal UsuarioAtual quem, @PathVariable long id) {
    return imagem.foto(id, quem);
  }

  @Exige(EDITAR)
  @PutMapping(FOTO)
  Fotos.Versao trocar(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @Valid @RequestBody Foto f) {
    return imagem.trocarFoto(id, f.imagem(), quem);
  }

  @Exige(EDITAR)
  @DeleteMapping(FOTO)
  Fotos.Versao remover(@AuthenticationPrincipal UsuarioAtual quem, @PathVariable long id) {
    return imagem.removerFoto(id, quem);
  }

  @Exige(EDITAR)
  @PostMapping(AUTORIZACAO)
  ImagemDosAlunos.DoAluno autorizar(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @Valid @RequestBody Autorizacao a) {
    return imagem.autorizar(id, a.responsavelId(), Datas.obrigatoria(a.data()), quem);
  }

  @Exige(EDITAR)
  @DeleteMapping(AUTORIZACAO)
  ImagemDosAlunos.DoAluno retirar(
      @AuthenticationPrincipal UsuarioAtual quem, @PathVariable long id) {
    return imagem.retirar(id, quem);
  }
}
