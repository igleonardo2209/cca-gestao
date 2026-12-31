package br.com.cca.gestao.configuracao.api;

import br.com.cca.gestao.compartilhado.seguranca.Exige;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.configuracao.aplicacao.ContratoDaEscola;
import br.com.cca.gestao.configuracao.aplicacao.EdicaoDeConfiguracoes;
import br.com.cca.gestao.configuracao.aplicacao.EdicaoDeConfiguracoes.Pagina;
import br.com.cca.gestao.configuracao.aplicacao.IdiomasDaEscola;
import br.com.cca.gestao.configuracao.aplicacao.Impressos;
import br.com.cca.gestao.configuracao.aplicacao.Instituicao;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Map;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/configuracoes")
class ConfiguracoesController {
  private static final String VER = "configuracoes:ver";

  record Idioma(
      @NotNull @Size(max = 60) String nome,
      @NotNull @Size(max = 20) List<@NotNull @Size(max = 40) String> niveis,
      @NotNull Boolean ativo) {}

  private final EdicaoDeConfiguracoes edicao;

  ConfiguracoesController(EdicaoDeConfiguracoes edicao) {
    this.edicao = edicao;
  }

  @Exige(VER)
  @GetMapping
  Pagina ver() {
    return edicao.ver();
  }

  @Exige(VER)
  @PutMapping("/instituicao")
  Pagina instituicao(
      @AuthenticationPrincipal UsuarioAtual quem, @Valid @RequestBody Instituicao d) {
    return edicao.gravar(d, quem);
  }

  @Exige(VER)
  @PutMapping("/documentos")
  Pagina documentos(@AuthenticationPrincipal UsuarioAtual quem, @Valid @RequestBody Impressos d) {
    return edicao.gravar(d, quem);
  }

  @Exige(VER)
  @PutMapping("/regras")
  Pagina regras(@AuthenticationPrincipal UsuarioAtual quem, @RequestBody Map<String, Object> d) {
    return edicao.gravarRegras(d, quem);
  }

  @Exige(VER)
  @PutMapping("/seguranca")
  Pagina seguranca(@AuthenticationPrincipal UsuarioAtual quem, @RequestBody Map<String, Object> d) {
    return edicao.gravarSeguranca(d, quem);
  }

  @Exige(VER)
  @PutMapping("/idiomas")
  Pagina idiomas(
      @AuthenticationPrincipal UsuarioAtual quem,
      @RequestBody @Size(max = 30) List<@NotNull @Valid Idioma> l) {
    return edicao.gravar(
        l.stream().map(i -> new IdiomasDaEscola.Ensinado(i.nome, i.niveis, i.ativo)).toList(),
        quem);
  }

  @Exige(VER)
  @PutMapping("/contrato")
  Pagina contrato(
      @AuthenticationPrincipal UsuarioAtual quem, @Valid @RequestBody ContratoDaEscola d) {
    return edicao.gravar(d, quem);
  }
}
