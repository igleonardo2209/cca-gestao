package br.com.cca.gestao.clube.api;

import br.com.cca.gestao.clube.aplicacao.Encontros;
import br.com.cca.gestao.clube.aplicacao.LeituraDoClube;
import br.com.cca.gestao.compartilhado.seguranca.Exige;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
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
@RequestMapping("/api/clube")
class ClubeController {
  private static final String VER = "clube:ver";
  private static final String MARCAR = "clube:marcar";
  private static final String HORA = "([01]\\d|2[0-3]):[0-5]\\d";

  record Dados(
      @NotNull String data,
      @NotNull @Pattern(regexp = HORA) String inicio,
      @NotNull @Pattern(regexp = HORA) String fim,
      @NotNull @Size(max = 200) String tema,
      @NotNull String idioma,
      @NotNull Long professorId) {
    Encontros.Enviado valor() {
      return new Encontros.Enviado(Datas.obrigatoria(data), inicio, fim, tema, idioma, professorId);
    }
  }

  record Marca(@NotNull Boolean venceu) {}

  private final Encontros encontros;
  private final LeituraDoClube leitura;

  ClubeController(Encontros encontros, LeituraDoClube leitura) {
    this.encontros = encontros;
    this.leitura = leitura;
  }

  @Exige(VER)
  @GetMapping
  LeituraDoClube.Painel painel(@AuthenticationPrincipal UsuarioAtual quem) {
    return leitura.painel(quem);
  }

  @Exige(MARCAR)
  @PostMapping
  LeituraDoClube.Painel criar(
      @AuthenticationPrincipal UsuarioAtual quem, @Valid @RequestBody Dados d) {
    encontros.criar(d.valor(), quem);
    return leitura.painel(quem);
  }

  @Exige(VER)
  @GetMapping("/{id}")
  LeituraDoClube.Folha ver(@AuthenticationPrincipal UsuarioAtual quem, @PathVariable long id) {
    return leitura.folha(id, quem);
  }

  @Exige(MARCAR)
  @PutMapping("/{id}")
  LeituraDoClube.Painel alterar(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @Valid @RequestBody Dados d) {
    encontros.alterar(id, d.valor(), quem);
    return leitura.painel(quem);
  }

  @Exige(MARCAR)
  @DeleteMapping("/{id}")
  LeituraDoClube.Painel excluir(@AuthenticationPrincipal UsuarioAtual quem, @PathVariable long id) {
    encontros.excluir(id, quem);
    return leitura.painel(quem);
  }

  @Exige(MARCAR)
  @PutMapping("/{id}/presencas/{alunoId}")
  LeituraDoClube.Folha marcar(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @PathVariable long alunoId,
      @Valid @RequestBody Marca m) {
    encontros.marcar(id, alunoId, m.venceu(), quem);
    return leitura.folha(id, quem);
  }

  @Exige(MARCAR)
  @DeleteMapping("/{id}/presencas/{alunoId}")
  LeituraDoClube.Folha desmarcar(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @PathVariable long alunoId) {
    encontros.marcar(id, alunoId, null, quem);
    return leitura.folha(id, quem);
  }

  @Exige(VER)
  @GetMapping("/alunos/{id}")
  List<LeituraDoClube.Ida> doAluno(
      @AuthenticationPrincipal UsuarioAtual quem, @PathVariable long id) {
    return leitura.doAluno(id, quem);
  }
}
