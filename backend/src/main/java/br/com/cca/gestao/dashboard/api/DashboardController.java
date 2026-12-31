package br.com.cca.gestao.dashboard.api;

import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.seguranca.Exige;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.dashboard.aplicacao.AlunosEmAtencao;
import br.com.cca.gestao.dashboard.aplicacao.Aniversarios;
import br.com.cca.gestao.dashboard.aplicacao.Dashboard;
import br.com.cca.gestao.dashboard.aplicacao.Escolhas;
import br.com.cca.gestao.dashboard.aplicacao.Graficos;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
class DashboardController {
  private static final String VER = "dashboard:ver";

  private final Dashboard dashboard;
  private final Graficos graficos;
  private final AlunosEmAtencao emAtencao;
  private final Aniversarios aniversarios;

  DashboardController(
      Dashboard dashboard,
      Graficos graficos,
      AlunosEmAtencao emAtencao,
      Aniversarios aniversarios) {
    this.dashboard = dashboard;
    this.graficos = graficos;
    this.emAtencao = emAtencao;
    this.aniversarios = aniversarios;
  }

  @Exige(VER)
  @GetMapping("/painel")
  Dashboard.Pagina ver(@AuthenticationPrincipal UsuarioAtual quem) {
    return dashboard.ver(quem);
  }

  @Exige(VER)
  @GetMapping("/painel/graficos")
  Graficos.Dados graficos(
      @AuthenticationPrincipal UsuarioAtual quem,
      @RequestParam(defaultValue = "180") String periodo,
      @RequestParam(defaultValue = "") String idioma,
      @RequestParam(required = false) Long turma,
      @RequestParam(required = false) Long professor) {
    return graficos.ver(new Graficos.Filtro(periodo, idioma, turma, professor), quem);
  }

  @Exige(VER)
  @PutMapping("/painel/preferencias")
  Escolhas escolher(
      @AuthenticationPrincipal UsuarioAtual quem, @Valid @RequestBody Escolhas novas) {
    return dashboard.escolher(novas, quem);
  }

  @Exige(VER)
  @DeleteMapping("/painel/preferencias")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void restaurar(@AuthenticationPrincipal UsuarioAtual quem) {
    dashboard.restaurar(quem);
  }

  @Exige("avaliacoes:ver")
  @GetMapping("/riscos")
  List<AlunosEmAtencao.Visto> riscos(
      @AuthenticationPrincipal UsuarioAtual quem,
      @RequestParam(required = false) Long aluno,
      @RequestParam(required = false) Long turma) {
    if (!quem.pode("frequencia:ver")) throw new Falha(403, "sem_permissao");
    return emAtencao.listar(aluno, turma, quem);
  }

  @Exige(VER)
  @GetMapping("/aniversariantes")
  List<Aniversarios.Aniversariante> aniversariantes(
      @AuthenticationPrincipal UsuarioAtual quem, @RequestParam(defaultValue = "0") int mes) {
    return aniversarios.doMes(mes, quem);
  }
}
