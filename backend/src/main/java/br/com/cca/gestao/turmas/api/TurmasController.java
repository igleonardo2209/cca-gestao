package br.com.cca.gestao.turmas.api;

import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos.AlunoResumo;
import br.com.cca.gestao.compartilhado.seguranca.Exige;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.compartilhado.valor.Horario;
import br.com.cca.gestao.turmas.aplicacao.AlunosNaTurma;
import br.com.cca.gestao.turmas.aplicacao.LeituraDeTurmas;
import br.com.cca.gestao.turmas.aplicacao.LeituraDeTurmas.Completa;
import br.com.cca.gestao.turmas.aplicacao.Substituicoes;
import br.com.cca.gestao.turmas.aplicacao.Turmas;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/turmas")
class TurmasController {
  private static final String VER = "turmas:ver";
  private static final String EDITAR = "turmas:editar";

  /**
   * @param autorizar gravar mesmo com conflito; só a direção pode
   */
  record Dados(
      @NotNull @Size(max = 100) String nome,
      @NotNull @Size(max = 40) String emoji,
      @NotNull String idioma,
      @NotNull Long livroId,
      @NotNull Long professorId,
      @NotNull Integer ano,
      @NotNull Integer capacidade,
      @NotNull @Size(max = 20) List<@NotNull @Valid Horario> horarios,
      Boolean autorizar) {
    Turmas.Enviada valor() {
      return new Turmas.Enviada(
          nome, emoji, idioma, livroId, professorId, ano, capacidade, horarios, sim(autorizar));
    }
  }

  record Entrada(@NotNull Long alunoId, Boolean autorizar) {}

  record Transferencia(@NotNull Long alunoId, @NotNull Long destinoId, Boolean autorizar) {}

  record Inicio(@NotNull Integer desde) {}

  record NovaSubstituicao(
      @NotNull Long substitutoId,
      @NotNull String inicio,
      @NotNull String fim,
      @NotNull @Size(max = 200) String motivo,
      Boolean autorizar) {}

  private final LeituraDeTurmas leitura;
  private final Turmas turmas;
  private final AlunosNaTurma alunos;
  private final Substituicoes substituicoes;

  TurmasController(
      LeituraDeTurmas leitura, Turmas turmas, AlunosNaTurma alunos, Substituicoes substituicoes) {
    this.leitura = leitura;
    this.turmas = turmas;
    this.alunos = alunos;
    this.substituicoes = substituicoes;
  }

  private static boolean sim(Boolean v) {
    return Boolean.TRUE.equals(v);
  }

  @Exige(VER)
  @GetMapping
  List<LeituraDeTurmas.Resumo> listar(@AuthenticationPrincipal UsuarioAtual quem) {
    return leitura.listar(quem);
  }

  @Exige(VER)
  @GetMapping("/{id}")
  Completa ver(@AuthenticationPrincipal UsuarioAtual quem, @PathVariable long id) {
    return leitura.ver(id, quem);
  }

  @Exige(EDITAR)
  @PostMapping
  Completa criar(@AuthenticationPrincipal UsuarioAtual quem, @Valid @RequestBody Dados d) {
    return turmas.criar(d.valor(), quem);
  }

  @Exige(EDITAR)
  @PutMapping("/{id}")
  Completa alterar(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @Valid @RequestBody Dados d) {
    return turmas.alterar(id, d.valor(), quem);
  }

  @Exige(EDITAR)
  @PostMapping("/{id}/encerrar")
  Completa encerrar(@AuthenticationPrincipal UsuarioAtual quem, @PathVariable long id) {
    return turmas.encerrar(id, quem);
  }

  @Exige(EDITAR)
  @GetMapping("/{id}/candidatos")
  List<AlunoResumo> candidatos(@AuthenticationPrincipal UsuarioAtual quem, @PathVariable long id) {
    return alunos.candidatos(id, quem);
  }

  @Exige(EDITAR)
  @PostMapping("/{id}/alunos")
  Completa incluir(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @Valid @RequestBody Entrada e) {
    return alunos.entrar(id, e.alunoId(), sim(e.autorizar()), quem);
  }

  @Exige(EDITAR)
  @PutMapping("/{id}/alunos/{aluno}")
  Completa mudarInicio(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @PathVariable long aluno,
      @Valid @RequestBody Inicio i) {
    return alunos.mudarInicio(id, aluno, i.desde(), quem);
  }

  @Exige(EDITAR)
  @DeleteMapping("/{id}/alunos/{aluno}")
  Completa retirar(
      @AuthenticationPrincipal UsuarioAtual quem, @PathVariable long id, @PathVariable long aluno) {
    return alunos.retirar(id, aluno, quem);
  }

  @Exige(EDITAR)
  @PostMapping("/{id}/transferencias")
  Completa transferir(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @Valid @RequestBody Transferencia t) {
    return alunos.transferir(id, t.alunoId(), t.destinoId(), sim(t.autorizar()), quem);
  }

  @Exige(EDITAR)
  @PostMapping("/{id}/substituicoes")
  Completa substituir(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @Valid @RequestBody NovaSubstituicao s) {
    return substituicoes.marcar(
        id,
        new Substituicoes.Nova(
            s.substitutoId(),
            Datas.obrigatoria(s.inicio()),
            Datas.obrigatoria(s.fim()),
            s.motivo(),
            sim(s.autorizar())),
        quem);
  }

  @Exige(EDITAR)
  @DeleteMapping("/{id}/substituicoes/{substituicao}")
  Completa removerSubstituicao(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @PathVariable long substituicao) {
    return substituicoes.remover(id, substituicao, quem);
  }
}
