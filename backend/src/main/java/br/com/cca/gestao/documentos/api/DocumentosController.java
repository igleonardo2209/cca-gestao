package br.com.cca.gestao.documentos.api;

import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos.ParaEscolha;
import br.com.cca.gestao.compartilhado.seguranca.Exige;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.documentos.aplicacao.DocumentoResumo;
import br.com.cca.gestao.documentos.aplicacao.Documentos;
import br.com.cca.gestao.documentos.aplicacao.Pedido;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/documentos")
class DocumentosController {
  private static final String VER = "documentos:ver";
  private final Documentos documentos;

  DocumentosController(Documentos documentos) {
    this.documentos = documentos;
  }

  @Exige(VER)
  @GetMapping
  List<DocumentoResumo> listar() {
    return documentos.listar();
  }

  @Exige(VER)
  @GetMapping("/alunos")
  List<ParaEscolha> alunos() {
    return documentos.alunos();
  }

  @Exige(VER)
  @GetMapping("/opcoes/{alunoId}")
  Documentos.Opcoes opcoes(@PathVariable long alunoId) {
    return documentos.opcoes(alunoId);
  }

  @Exige(VER)
  @GetMapping("/{id}")
  Documentos.Documento ver(@AuthenticationPrincipal UsuarioAtual quem, @PathVariable long id) {
    return documentos.ver(id, quem);
  }

  @Exige(VER)
  @PostMapping("/previa")
  Documentos.Documento previa(
      @AuthenticationPrincipal UsuarioAtual quem, @Valid @RequestBody Pedido p) {
    return documentos.previa(p, quem);
  }

  @Exige(VER)
  @PostMapping
  Documentos.Documento emitir(
      @AuthenticationPrincipal UsuarioAtual quem, @Valid @RequestBody Pedido p) {
    return documentos.emitir(p, quem);
  }
}
