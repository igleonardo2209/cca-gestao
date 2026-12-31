package br.com.cca.gestao.matriculas.api;

import br.com.cca.gestao.compartilhado.seguranca.Exige;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.matriculas.aplicacao.ContratoResumo;
import br.com.cca.gestao.matriculas.aplicacao.Contratos;
import br.com.cca.gestao.matriculas.aplicacao.PedidoDeContrato;
import br.com.cca.gestao.matriculas.aplicacao.Preenchimento;
import br.com.cca.gestao.matriculas.aplicacao.Rematriculas;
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

@RestController
@RequestMapping("/api/matriculas")
class MatriculasController {
  private static final String VER = "matriculas:ver";
  private static final String EDITAR = "matriculas:editar";

  record Periodo(
      @NotNull Integer ano,
      @NotNull @Size(max = 10) String inicio,
      @NotNull @Size(max = 10) String fim) {}

  record Assinatura(
      @NotNull @Size(max = 10) String data,
      @NotNull @Size(max = 20) List<@NotNull Long> anexoIds) {}

  record Cancelamento(@NotNull @Size(max = 1000) String motivo) {}

  private final Contratos contratos;
  private final Rematriculas rematriculas;
  private final Preenchimento preenchimento;

  MatriculasController(
      Contratos contratos, Rematriculas rematriculas, Preenchimento preenchimento) {
    this.contratos = contratos;
    this.rematriculas = rematriculas;
    this.preenchimento = preenchimento;
  }

  @Exige(VER)
  @GetMapping
  Rematriculas.Painel painel() {
    return rematriculas.painel();
  }

  @Exige("matriculas:periodo")
  @PutMapping("/periodo")
  Rematriculas.Painel periodo(@Valid @RequestBody Periodo p) {
    return rematriculas.gravar(p.ano, p.inicio, p.fim);
  }

  @Exige(EDITAR)
  @GetMapping("/alunos")
  List<?> alunos() {
    return contratos.alunos();
  }

  @Exige(EDITAR)
  @GetMapping("/opcoes/{alunoId}")
  Preenchimento.Opcoes opcoes(@PathVariable long alunoId) {
    return preenchimento.opcoes(alunoId);
  }

  @Exige(VER)
  @GetMapping("/aluno/{alunoId}")
  List<ContratoResumo> doAluno(@PathVariable long alunoId) {
    return contratos.doAluno(alunoId);
  }

  @Exige(VER)
  @GetMapping("/{id}")
  Contratos.Aberto ver(@PathVariable long id) {
    return contratos.ver(id);
  }

  @Exige(EDITAR)
  @PostMapping("/previa")
  Contratos.Aberto previa(
      @AuthenticationPrincipal UsuarioAtual quem, @Valid @RequestBody PedidoDeContrato p) {
    return contratos.previa(p, quem);
  }

  @Exige(EDITAR)
  @PostMapping
  Contratos.Aberto emitir(
      @AuthenticationPrincipal UsuarioAtual quem, @Valid @RequestBody PedidoDeContrato p) {
    return contratos.emitir(p, quem);
  }

  @Exige(EDITAR)
  @PutMapping("/{id}/assinatura")
  Contratos.Aberto assinar(
      @PathVariable long id,
      @AuthenticationPrincipal UsuarioAtual quem,
      @Valid @RequestBody Assinatura a) {
    return contratos.assinar(id, a.data, a.anexoIds, quem);
  }

  @Exige(EDITAR)
  @PostMapping("/{id}/cancelamento")
  Contratos.Aberto cancelar(
      @PathVariable long id,
      @AuthenticationPrincipal UsuarioAtual quem,
      @Valid @RequestBody Cancelamento c) {
    return contratos.cancelar(id, c.motivo, quem);
  }
}
