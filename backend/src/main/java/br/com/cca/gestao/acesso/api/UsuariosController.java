package br.com.cca.gestao.acesso.api;

import br.com.cca.gestao.acesso.aplicacao.Cargos;
import br.com.cca.gestao.acesso.aplicacao.Usuarios;
import br.com.cca.gestao.compartilhado.seguranca.Alcance;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import br.com.cca.gestao.compartilhado.seguranca.Exige;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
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

/** Usuários e permissões: só a direção. */
@RestController
class UsuariosController {
  private static final String VER = "usuarios:ver";

  record Novo(
      @NotNull Long colaboradorId,
      @NotNull @Size(max = 254) String email,
      @NotNull @Size(max = 40) String usuario,
      @NotNull Cargo cargo) {}

  record NovoPainel(
      @NotBlank @Size(max = 60) String nome, @NotNull @Size(max = 40) String usuario) {}

  record Dados(
      @NotNull @Size(max = 254) String email,
      @NotNull @Size(max = 40) String usuario,
      @NotNull Cargo cargo) {}

  record Situacao(@NotNull Boolean ativo) {}

  record Regra(
      @NotNull Alcance alcance, @NotNull @Size(max = 100) List<@NotNull String> permissoes) {}

  private final Usuarios usuarios;
  private final Cargos cargos;

  UsuariosController(Usuarios usuarios, Cargos cargos) {
    this.usuarios = usuarios;
    this.cargos = cargos;
  }

  @Exige(VER)
  @GetMapping("/api/usuarios")
  List<Usuarios.Resumo> listar() {
    return usuarios.listar();
  }

  @Exige(VER)
  @GetMapping("/api/usuarios/disponiveis")
  List<Usuarios.SemAcesso> disponiveis() {
    return usuarios.semAcesso();
  }

  @Exige(VER)
  @PostMapping("/api/usuarios")
  Usuarios.ComSenha criar(@AuthenticationPrincipal UsuarioAtual quem, @Valid @RequestBody Novo n) {
    return usuarios.criar(
        n.colaboradorId(), new Usuarios.Login(n.email(), n.usuario()), n.cargo(), quem);
  }

  @Exige(VER)
  @PostMapping("/api/usuarios/tv")
  Usuarios.ComSenha criarPainel(
      @AuthenticationPrincipal UsuarioAtual quem, @Valid @RequestBody NovoPainel n) {
    return usuarios.criarPainel(n.nome(), n.usuario(), quem);
  }

  @Exige(VER)
  @GetMapping("/api/usuarios/{id}")
  Usuarios.Completo ver(@AuthenticationPrincipal UsuarioAtual quem, @PathVariable long id) {
    return usuarios.ver(id, quem);
  }

  @Exige(VER)
  @PutMapping("/api/usuarios/{id}")
  Usuarios.Completo alterar(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @Valid @RequestBody Dados d) {
    return usuarios.alterar(id, new Usuarios.Login(d.email(), d.usuario()), d.cargo(), quem);
  }

  @Exige(VER)
  @PostMapping("/api/usuarios/{id}/desbloqueio")
  Usuarios.Completo desbloquear(@AuthenticationPrincipal UsuarioAtual quem, @PathVariable long id) {
    return usuarios.desbloquear(id, quem);
  }

  @Exige(VER)
  @PostMapping("/api/usuarios/{id}/senha")
  Usuarios.ComSenha novaSenha(@AuthenticationPrincipal UsuarioAtual quem, @PathVariable long id) {
    return usuarios.novaSenha(id, quem);
  }

  @Exige(VER)
  @DeleteMapping("/api/usuarios/{id}/dois-fatores")
  Usuarios.Completo desligarDoisFatores(
      @AuthenticationPrincipal UsuarioAtual quem, @PathVariable long id) {
    return usuarios.desligarDoisFatores(id, quem);
  }

  @Exige(VER)
  @PutMapping("/api/usuarios/{id}/situacao")
  Usuarios.Completo ativar(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @Valid @RequestBody Situacao s) {
    return usuarios.ativar(id, s.ativo(), quem);
  }

  @Exige(VER)
  @GetMapping("/api/permissoes/{cargo}")
  Cargos.DoCargo permissoes(@PathVariable Cargo cargo) {
    return cargos.ver(cargo);
  }

  @Exige(VER)
  @PutMapping("/api/permissoes/{cargo}")
  Cargos.DoCargo gravarPermissoes(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable Cargo cargo,
      @Valid @RequestBody Regra r) {
    return cargos.gravar(cargo, r.alcance(), r.permissoes(), quem);
  }
}
