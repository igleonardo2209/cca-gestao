package br.com.cca.gestao.frequencia.api;

import br.com.cca.gestao.compartilhado.seguranca.Exige;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.frequencia.aplicacao.Reposicoes;
import br.com.cca.gestao.frequencia.dominio.Reposicao;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/reposicoes")
class ReposicoesController {
  private static final String VER = "frequencia:ver";
  private static final String MARCAR = "reposicoes:marcar";
  private static final String HORA = "([01]\\d|2[0-3]):[0-5]\\d";

  record Dados(
      @NotNull Long professorId,
      @NotNull String data,
      @NotNull @Pattern(regexp = HORA) String inicio,
      @NotNull @Pattern(regexp = HORA) String fim) {
    Reposicao.Encontro valor() {
      return new Reposicao.Encontro(professorId, Datas.obrigatoria(data), inicio, fim);
    }
  }

  record Nova(
      @NotNull Long alunoId,
      @NotNull Long turmaId,
      @NotNull String dataFalta,
      @NotNull Long professorId,
      @NotNull String data,
      @NotNull @Pattern(regexp = HORA) String inicio,
      @NotNull @Pattern(regexp = HORA) String fim) {}

  record Resultado(@NotNull Boolean veio, @NotNull @Size(max = 500) String feito) {}

  private final Reposicoes reposicoes;

  ReposicoesController(Reposicoes reposicoes) {
    this.reposicoes = reposicoes;
  }

  @Exige(VER)
  @GetMapping
  Reposicoes.Painel painel(
      @AuthenticationPrincipal UsuarioAtual quem, @RequestParam(required = false) Long aluno) {
    return reposicoes.painel(aluno, quem);
  }

  @Exige(MARCAR)
  @PostMapping
  Reposicoes.Painel marcar(
      @AuthenticationPrincipal UsuarioAtual quem,
      @RequestParam(required = false) Long aluno,
      @Valid @RequestBody Nova n) {
    reposicoes.marcar(
        new Reposicao.Falta(n.alunoId(), n.turmaId(), Datas.obrigatoria(n.dataFalta())),
        new Reposicao.Encontro(n.professorId(), Datas.obrigatoria(n.data()), n.inicio(), n.fim()),
        quem);
    return reposicoes.painel(aluno, quem);
  }

  @Exige(MARCAR)
  @PutMapping("/{id}")
  Reposicoes.Painel remarcar(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @RequestParam(required = false) Long aluno,
      @Valid @RequestBody Dados d) {
    reposicoes.remarcar(id, d.valor(), quem);
    return reposicoes.painel(aluno, quem);
  }

  @Exige(MARCAR)
  @DeleteMapping("/{id}")
  Reposicoes.Painel cancelar(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @RequestParam(required = false) Long aluno) {
    reposicoes.cancelar(id, quem);
    return reposicoes.painel(aluno, quem);
  }

  @Exige(VER)
  @PutMapping("/{id}/resultado")
  Reposicoes.Painel confirmar(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @RequestParam(required = false) Long aluno,
      @Valid @RequestBody Resultado r) {
    reposicoes.confirmar(id, r.veio(), r.feito(), quem);
    return reposicoes.painel(aluno, quem);
  }
}
