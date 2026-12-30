package br.com.cca.gestao.equipe.api;

import br.com.cca.gestao.compartilhado.seguranca.Exige;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.compartilhado.valor.Endereco;
import br.com.cca.gestao.compartilhado.valor.Horario;
import br.com.cca.gestao.equipe.aplicacao.Fichas;
import br.com.cca.gestao.equipe.dominio.Colaborador;
import br.com.cca.gestao.equipe.dominio.Colaborador.Tipo;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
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
import org.springframework.web.bind.annotation.RestController;

@RestController
class EquipeController {
  record Dados(
      @NotBlank @Size(max = 150) String nome,
      @NotNull @Size(max = 20) String cpf,
      @NotNull String nascimento,
      @NotNull @Size(max = 20) String telefone,
      @NotNull @Size(max = 254) String email,
      @NotNull @Valid Endereco endereco,
      @NotNull String admissao,
      @NotNull String desligamento,
      @NotNull Boolean ativo,
      @NotNull @Size(max = 60) String cargo,
      @NotNull @Size(max = 100) String setor,
      @NotNull @Size(max = 500) String formacao,
      @NotNull @Size(max = 20) List<@NotNull String> idiomas,
      @NotNull @Size(max = 50) List<@NotNull @Valid Horario> disponibilidade) {
    Colaborador.Dados valor() {
      return new Colaborador.Dados(
          nome,
          cpf,
          Datas.ler(nascimento),
          telefone,
          email,
          endereco,
          Datas.obrigatoria(admissao),
          Datas.ler(desligamento),
          ativo,
          cargo,
          setor,
          formacao,
          idiomas,
          disponibilidade);
    }
  }

  record Ausencia(
      @NotNull br.com.cca.gestao.equipe.dominio.Ausencia.Tipo tipo,
      @NotNull String inicio,
      @NotNull String fim,
      Integer minutos,
      @NotNull @Size(max = 500) String motivo,
      @NotNull Boolean justificada) {
    Fichas.NovaAusencia valor() {
      return new Fichas.NovaAusencia(
          tipo,
          Datas.obrigatoria(inicio),
          Datas.obrigatoria(fim),
          minutos,
          motivo,
          justificada);
    }
  }

  private final Fichas fichas;

  EquipeController(Fichas fichas) {
    this.fichas = fichas;
  }

  @Exige("professores:ver")
  @GetMapping("/api/professores")
  List<Fichas.Completa> professors() {
    return fichas.listar(Tipo.PROFESSOR);
  }

  @Exige("professores:ver")
  @GetMapping("/api/professores/{id}")
  Fichas.Completa professor(@PathVariable long id) {
    return fichas.ver(Tipo.PROFESSOR, id);
  }

  @Exige("professores:editar")
  @PostMapping("/api/professores")
  Fichas.Completa criarProfessor(
      @AuthenticationPrincipal UsuarioAtual quem, @Valid @RequestBody Dados d) {
    return fichas.criar(Tipo.PROFESSOR, d.valor(), quem);
  }

  @Exige("professores:editar")
  @PutMapping("/api/professores/{id}")
  Fichas.Completa alterarProfessor(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @Valid @RequestBody Dados d) {
    return fichas.alterar(Tipo.PROFESSOR, id, d.valor(), quem);
  }

  @Exige("funcionarios:ver")
  @GetMapping("/api/funcionarios")
  List<Fichas.Completa> funcionarios() {
    return fichas.listar(Tipo.FUNCIONARIO);
  }

  @Exige("funcionarios:ver")
  @GetMapping("/api/funcionarios/{id}")
  Fichas.Completa funcionario(@PathVariable long id) {
    return fichas.ver(Tipo.FUNCIONARIO, id);
  }

  @Exige("funcionarios:editar")
  @PostMapping("/api/funcionarios")
  Fichas.Completa criarFuncionario(
      @AuthenticationPrincipal UsuarioAtual quem, @Valid @RequestBody Dados d) {
    return fichas.criar(Tipo.FUNCIONARIO, d.valor(), quem);
  }

  @Exige("funcionarios:editar")
  @PutMapping("/api/funcionarios/{id}")
  Fichas.Completa alterarFuncionario(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @Valid @RequestBody Dados d) {
    return fichas.alterar(Tipo.FUNCIONARIO, id, d.valor(), quem);
  }

  @Exige("ausencias:registrar")
  @PostMapping("/api/professores/{id}/ausencias")
  Fichas.Completa registrarAusencia(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @Valid @RequestBody Ausencia a) {
    return fichas.registrarAusencia(id, a.valor(), quem);
  }

  @Exige("ausencias:registrar")
  @DeleteMapping("/api/professores/{id}/ausencias/{ausencia}")
  Fichas.Completa removerAusencia(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @PathVariable long ausencia) {
    return fichas.removerAusencia(id, ausencia, quem);
  }
}
