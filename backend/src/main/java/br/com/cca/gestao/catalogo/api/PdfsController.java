package br.com.cca.gestao.catalogo.api;

import br.com.cca.gestao.catalogo.aplicacao.PdfsDosLivros;
import br.com.cca.gestao.catalogo.aplicacao.PdfsDosLivros.Lugar;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.seguranca.Exige;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import org.apache.tomcat.util.http.fileupload.FileItemIterator;
import org.apache.tomcat.util.http.fileupload.FileItemStream;
import org.apache.tomcat.util.http.fileupload.FileUpload;
import org.apache.tomcat.util.http.fileupload.FileUploadException;
import org.apache.tomcat.util.http.fileupload.UploadContext;
import org.springframework.core.io.InputStreamResource;
import org.springframework.core.io.Resource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
class PdfsController {
  private static final String LIVRO = "/api/livros/{id}/pdf";
  private static final String PROVA = "/api/livros/{id}/provas/{prova}";
  private static final String GABARITO = "/api/livros/{id}/gabaritos/{prova}";
  private static final String VER = "gerador:ver";
  private static final String EDITAR = "materiais:pdf";

  record Numeracao(@NotNull Integer primeira) {}

  private record Envio(HttpServletRequest r) implements UploadContext {
    @Override
    public String getCharacterEncoding() {
      return StandardCharsets.UTF_8.name();
    }

    @Override
    public String getContentType() {
      return r.getContentType();
    }

    @Override
    public long contentLength() {
      return r.getContentLengthLong();
    }

    @Override
    public InputStream getInputStream() throws IOException {
      return r.getInputStream();
    }
  }

  private final PdfsDosLivros pdfs;

  PdfsController(PdfsDosLivros pdfs) {
    this.pdfs = pdfs;
  }

  @Exige(VER)
  @GetMapping(LIVRO)
  ResponseEntity<Resource> abrir(@PathVariable long id) {
    return enviar(pdfs.abrir(id, Lugar.LIVRO));
  }

  @Exige(VER)
  @GetMapping(PROVA)
  ResponseEntity<Resource> abrirProva(@PathVariable long id, @PathVariable String prova) {
    return enviar(pdfs.abrir(id, new Lugar(prova, false)));
  }

  @Exige(VER)
  @GetMapping(GABARITO)
  ResponseEntity<Resource> abrirGabarito(@PathVariable long id, @PathVariable String prova) {
    return enviar(pdfs.abrir(id, new Lugar(prova, true)));
  }

  @Exige(EDITAR)
  @PutMapping(LIVRO)
  PdfsDosLivros.Pdf guardar(
      @AuthenticationPrincipal UsuarioAtual quem, @PathVariable long id, HttpServletRequest r)
      throws IOException {
    return receber(r, id, Lugar.LIVRO, quem);
  }

  @Exige(EDITAR)
  @PutMapping(PROVA)
  PdfsDosLivros.Pdf guardarProva(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @PathVariable String prova,
      HttpServletRequest r)
      throws IOException {
    return receber(r, id, new Lugar(prova, false), quem);
  }

  @Exige(EDITAR)
  @PutMapping(GABARITO)
  PdfsDosLivros.Pdf guardarGabarito(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @PathVariable String prova,
      HttpServletRequest r)
      throws IOException {
    return receber(r, id, new Lugar(prova, true), quem);
  }

  @Exige(EDITAR)
  @PatchMapping(LIVRO)
  PdfsDosLivros.Pdf numerar(@PathVariable long id, @Valid @RequestBody Numeracao n) {
    return pdfs.numerar(id, n.primeira);
  }

  @Exige(EDITAR)
  @DeleteMapping(LIVRO)
  void remover(@PathVariable long id) {
    pdfs.remover(id, Lugar.LIVRO);
  }

  @Exige(EDITAR)
  @DeleteMapping(PROVA)
  void removerProva(@PathVariable long id, @PathVariable String prova) {
    pdfs.remover(id, new Lugar(prova, false));
  }

  @Exige(EDITAR)
  @DeleteMapping(GABARITO)
  void removerGabarito(@PathVariable long id, @PathVariable String prova) {
    pdfs.remover(id, new Lugar(prova, true));
  }

  /**
   * Lê o formulário direto da rede. Pelo caminho comum, o arquivo inteiro ficaria na memória ou,
   * sem cifra, em uma pasta temporária.
   */
  private PdfsDosLivros.Pdf receber(HttpServletRequest r, long id, Lugar lugar, UsuarioAtual quem)
      throws IOException {
    try {
      FileItemIterator partes = new FileUpload().getItemIterator(new Envio(r));
      while (partes.hasNext()) {
        FileItemStream parte = partes.next();
        if (parte.isFormField() || !parte.getFieldName().equals("arquivo")) continue;
        try (InputStream conteudo = parte.openStream()) {
          return pdfs.guardar(id, lugar, parte.getName(), conteudo, quem);
        }
      }
    } catch (FileUploadException e) {
      throw Falha.invalido();
    }
    throw Falha.invalido();
  }

  /** Sempre para baixar e sem dizer o tipo: o navegador não abre como página. */
  private static ResponseEntity<Resource> enviar(PdfsDosLivros.Aberto a) {
    return ResponseEntity.ok()
        .contentType(MediaType.APPLICATION_OCTET_STREAM)
        .contentLength(a.tamanho())
        .header(
            HttpHeaders.CONTENT_DISPOSITION,
            ContentDisposition.attachment()
                .filename(a.nome(), StandardCharsets.UTF_8)
                .build()
                .toString())
        .body(new InputStreamResource(a.conteudo()));
  }
}
