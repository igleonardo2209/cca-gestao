package br.com.cca.gestao.comunicados.api;

import br.com.cca.gestao.compartilhado.seguranca.Exige;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.comunicados.aplicacao.Comunicados;
import br.com.cca.gestao.comunicados.dominio.Comunicado;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Map;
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
@RequestMapping("/api/comunicados")
class ComunicadosController {
  private static final String VER = "comunicados:ver";
  private static final String EDITAR = "comunicados:editar";

  /**
   * @param anexoIds recusado até o módulo de anexos existir: aceitar calado perderia o arquivo
   */
  record Dados(
      @NotNull @Size(max = 120) String titulo,
      @NotNull @Size(max = 5000) String conteudo,
      @NotNull String publicacao,
      @NotNull Comunicado.Prioridade prioridade,
      @Size(max = 0) List<Long> anexoIds) {
    Comunicado.Dados valor() {
      return new Comunicado.Dados(titulo, conteudo, Datas.obrigatoria(publicacao), prioridade);
    }
  }

  private final Comunicados comunicados;

  ComunicadosController(Comunicados comunicados) {
    this.comunicados = comunicados;
  }

  @Exige(VER)
  @GetMapping
  List<Comunicados.Resumo> listar(@AuthenticationPrincipal UsuarioAtual quem) {
    return comunicados.listar(quem);
  }

  @Exige(VER)
  @GetMapping("/{id}")
  Comunicados.Completo ver(@AuthenticationPrincipal UsuarioAtual quem, @PathVariable long id) {
    return comunicados.ver(id, quem);
  }

  @Exige(VER)
  @PostMapping("/{id}/leitura")
  Comunicados.Completo confirmarLeitura(
      @AuthenticationPrincipal UsuarioAtual quem, @PathVariable long id) {
    return comunicados.confirmarLeitura(id, quem);
  }

  @Exige(EDITAR)
  @PostMapping
  Comunicados.Completo criar(
      @AuthenticationPrincipal UsuarioAtual quem, @Valid @RequestBody Dados d) {
    return comunicados.criar(d.valor(), quem);
  }

  @Exige(EDITAR)
  @PutMapping("/{id}")
  Comunicados.Completo alterar(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @Valid @RequestBody Dados d) {
    return comunicados.alterar(id, d.valor(), quem);
  }

  @Exige(EDITAR)
  @DeleteMapping("/{id}")
  Map<String, Object> excluir(@AuthenticationPrincipal UsuarioAtual quem, @PathVariable long id) {
    comunicados.excluir(id, quem);
    return Map.of();
  }
}
