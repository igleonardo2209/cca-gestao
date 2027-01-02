package br.com.cca.gestao.alunos.api;

import br.com.cca.gestao.alunos.aplicacao.AlunoEnviado;
import br.com.cca.gestao.alunos.aplicacao.Alunos;
import br.com.cca.gestao.alunos.aplicacao.Anotacoes;
import br.com.cca.gestao.alunos.aplicacao.Importacao;
import br.com.cca.gestao.alunos.aplicacao.Responsaveis;
import br.com.cca.gestao.alunos.dominio.Aluno;
import br.com.cca.gestao.compartilhado.seguranca.Exige;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.compartilhado.valor.Endereco;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.io.IOException;
import java.util.List;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
class AlunosController {
  private static final String VER = "alunos:ver";
  private static final String EDITAR = "alunos:editar";
  private static final String LER_ANOTACAO = "anotacoes:ver";
  private static final String ANOTAR = "anotacoes:escrever";
  private static final MediaType XLSX =
      MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");

  record Situacao(@NotNull Aluno.Situacao situacao) {}

  record Teste(
      @NotNull String data,
      @NotNull String nivel,
      @NotNull @Size(max = 200) String resultado,
      @NotNull @Size(max = 150) String aplicadoPor,
      @NotNull @Size(max = 1000) String observacao) {
    Alunos.Teste valor() {
      return new Alunos.Teste(Datas.obrigatoria(data), nivel, resultado, aplicadoPor, observacao);
    }
  }

  record NovoIdioma(@NotNull String idioma, @NotNull Long livroId, @Valid Teste teste) {}

  record Idioma(@NotNull String idioma) {}

  record Texto(@NotNull @Size(max = 2000) String texto) {}

  record DadosResponsavel(
      @NotNull @Size(max = 200) String nome,
      @NotNull @Size(max = 20) String telefone,
      @NotNull @Size(max = 254) String email,
      @NotNull @Valid Endereco endereco) {}

  private final Alunos alunos;
  private final Responsaveis responsaveis;
  private final Anotacoes anotacoes;
  private final Importacao importacao;

  AlunosController(
      Alunos alunos, Responsaveis responsaveis, Anotacoes anotacoes, Importacao importacao) {
    this.alunos = alunos;
    this.responsaveis = responsaveis;
    this.anotacoes = anotacoes;
    this.importacao = importacao;
  }

  @Exige(VER)
  @GetMapping("/api/alunos")
  List<Alunos.Completo> listar(@AuthenticationPrincipal UsuarioAtual quem) {
    return alunos.listar(quem);
  }

  @Exige(VER)
  @GetMapping("/api/alunos/{id}")
  Alunos.Completo ver(@AuthenticationPrincipal UsuarioAtual quem, @PathVariable long id) {
    return alunos.ver(id, quem);
  }

  @Exige(EDITAR)
  @PostMapping("/api/alunos")
  Alunos.Completo criar(
      @AuthenticationPrincipal UsuarioAtual quem, @Valid @RequestBody AlunoEnviado a) {
    return alunos.criar(a, quem);
  }

  @Exige(EDITAR)
  @PutMapping("/api/alunos/{id}")
  Alunos.Completo alterar(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @Valid @RequestBody AlunoEnviado a) {
    return alunos.alterar(id, a, quem);
  }

  @Exige(EDITAR)
  @PostMapping("/api/alunos/{id}/situacao")
  Alunos.Completo mudarSituacao(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @Valid @RequestBody Situacao s) {
    return alunos.mudarSituacao(id, s.situacao(), quem);
  }

  @Exige(EDITAR)
  @PostMapping("/api/alunos/{id}/idiomas")
  Alunos.Completo definirIdioma(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @Valid @RequestBody NovoIdioma n) {
    return alunos.definirIdioma(
        id, n.idioma(), n.livroId(), n.teste() == null ? null : n.teste().valor(), quem);
  }

  @Exige(EDITAR)
  @PostMapping("/api/alunos/{id}/idiomas/interromper")
  Alunos.Completo interromperIdioma(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @Valid @RequestBody Idioma i) {
    return alunos.interromperIdioma(id, i.idioma(), quem);
  }

  @Exige(EDITAR)
  @GetMapping("/api/alunos/importacao/modelo")
  ResponseEntity<byte[]> modelo() {
    return ResponseEntity.ok()
        .contentType(XLSX)
        .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"alunos.xlsx\"")
        .body(importacao.modelo());
  }

  @Exige(EDITAR)
  @PostMapping("/api/alunos/importacao")
  List<Importacao.Linha> conferir(@RequestPart("arquivo") MultipartFile arquivo)
      throws IOException {
    return importacao.conferir(arquivo.getBytes());
  }

  @Exige(EDITAR)
  @PostMapping("/api/alunos/importacao/confirmar")
  Importacao.Resultado importar(
      @AuthenticationPrincipal UsuarioAtual quem,
      @RequestBody @NotNull @Size(max = Importacao.MAX_LINHAS)
          List<Importacao.@NotNull @Valid Linha> linhas) {
    return importacao.confirmar(linhas, quem);
  }

  @Exige(LER_ANOTACAO)
  @GetMapping("/api/alunos/{id}/anotacoes")
  Anotacoes.Lista anotacoes(@AuthenticationPrincipal UsuarioAtual quem, @PathVariable long id) {
    return anotacoes.listar(id, quem);
  }

  @Exige(ANOTAR)
  @PostMapping("/api/alunos/{id}/anotacoes")
  Anotacoes.Lista anotar(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @Valid @RequestBody Texto t) {
    return anotacoes.criar(id, t.texto(), quem);
  }

  @Exige(ANOTAR)
  @PutMapping("/api/alunos/{id}/anotacoes/{anotacao}")
  Anotacoes.Lista alterarAnotacao(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @PathVariable long anotacao,
      @Valid @RequestBody Texto t) {
    return anotacoes.alterar(id, anotacao, t.texto(), quem);
  }

  @Exige(ANOTAR)
  @DeleteMapping("/api/alunos/{id}/anotacoes/{anotacao}")
  Anotacoes.Lista excluirAnotacao(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @PathVariable long anotacao) {
    return anotacoes.excluir(id, anotacao, quem);
  }

  /** O professor vê o contato dentro da ficha do aluno dele, não a lista da escola. */
  @Exige(value = VER, todasTurmas = true)
  @GetMapping("/api/responsaveis")
  List<Responsaveis.Completo> responsaveis() {
    return responsaveis.listar();
  }

  @Exige(value = VER, todasTurmas = true)
  @GetMapping("/api/responsaveis/{id}")
  Responsaveis.Completo responsavel(@PathVariable long id) {
    return responsaveis.ver(id);
  }

  @Exige(EDITAR)
  @PutMapping("/api/responsaveis/{id}")
  Responsaveis.Completo alterarResponsavel(
      @PathVariable long id, @Valid @RequestBody DadosResponsavel d) {
    return responsaveis.alterar(id, d.nome(), d.telefone(), d.email(), d.endereco());
  }
}
