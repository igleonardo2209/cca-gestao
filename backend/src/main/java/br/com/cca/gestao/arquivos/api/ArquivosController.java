package br.com.cca.gestao.arquivos.api;

import br.com.cca.gestao.arquivos.aplicacao.Anexos;
import br.com.cca.gestao.compartilhado.seguranca.Autenticado;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/arquivos")
class ArquivosController {
  private final Anexos anexos;

  ArquivosController(Anexos anexos) {
    this.anexos = anexos;
  }

  /** Quem pode usar o arquivo é conferido ao salvar o registro. */
  @Autenticado
  @PostMapping
  Anexos.Anexo enviar(
      @AuthenticationPrincipal UsuarioAtual quem, @RequestPart("arquivo") MultipartFile arquivo)
      throws IOException {
    return anexos.enviar(arquivo.getOriginalFilename(), arquivo.getBytes(), quem);
  }

  /** Sempre para baixar e sem dizer o tipo: o navegador não abre como página. */
  @Autenticado
  @GetMapping("/{id}")
  ResponseEntity<byte[]> abrir(@AuthenticationPrincipal UsuarioAtual quem, @PathVariable long id) {
    Anexos.Aberto a = anexos.abrir(id, quem);
    return ResponseEntity.ok()
        .contentType(MediaType.APPLICATION_OCTET_STREAM)
        .header(
            HttpHeaders.CONTENT_DISPOSITION,
            ContentDisposition.attachment()
                .filename(a.nome(), StandardCharsets.UTF_8)
                .build()
                .toString())
        .body(a.conteudo());
  }
}
