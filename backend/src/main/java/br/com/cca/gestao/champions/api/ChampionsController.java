package br.com.cca.gestao.champions.api;

import br.com.cca.gestao.champions.aplicacao.FormasDePontuar;
import br.com.cca.gestao.champions.aplicacao.HistoricoDosPontos;
import br.com.cca.gestao.champions.aplicacao.SemanasDoChampions;
import br.com.cca.gestao.compartilhado.seguranca.Exige;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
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
@RequestMapping("/api/champions")
class ChampionsController {
  private static final String VER = "champions:ver";
  private static final String LANCAR = "champions:lancar";
  private static final String EDITAR = "champions:editar";

  record Item(
      @NotNull Long criterioId,
      @NotNull Integer quantidade,
      @NotNull @Size(max = 999) List<@NotNull Long> alunoIds) {
    SemanasDoChampions.Enviado valor() {
      return new SemanasDoChampions.Enviado(criterioId, quantidade, alunoIds);
    }
  }

  record Itens(@NotNull @Size(max = 200) List<@NotNull @Valid Item> itens) {}

  record Forma(@NotNull @Size(max = 200) String nome, @NotNull Integer pontos) {}

  private final HistoricoDosPontos historico;
  private final SemanasDoChampions semanas;
  private final FormasDePontuar formas;

  ChampionsController(
      HistoricoDosPontos historico, SemanasDoChampions semanas, FormasDePontuar formas) {
    this.historico = historico;
    this.semanas = semanas;
    this.formas = formas;
  }

  @Exige(VER)
  @GetMapping("/historico/{periodo}")
  HistoricoDosPontos.Historico historico(
      @AuthenticationPrincipal UsuarioAtual quem, @PathVariable String periodo) {
    return historico.ver(periodo, quem);
  }

  @Exige(VER)
  @GetMapping("/semanas/{dia}")
  SemanasDoChampions.Semana semana(
      @AuthenticationPrincipal UsuarioAtual quem, @PathVariable String dia) {
    return semanas.ver(Datas.obrigatoria(dia), quem);
  }

  @Exige(LANCAR)
  @PutMapping("/semanas/{dia}/turmas/{id}")
  SemanasDoChampions.Semana lancar(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable String dia,
      @PathVariable long id,
      @Valid @RequestBody Itens d) {
    var data = Datas.obrigatoria(dia);
    semanas.lancar(data, id, d.itens().stream().map(Item::valor).toList(), quem);
    return semanas.ver(data, quem);
  }

  @Exige(EDITAR)
  @PostMapping("/criterios")
  List<FormasDePontuar.Forma> criar(@Valid @RequestBody Forma f) {
    formas.criar(f.nome(), f.pontos());
    return formas.listar();
  }

  @Exige(EDITAR)
  @PutMapping("/criterios/{id}")
  List<FormasDePontuar.Forma> alterar(@PathVariable long id, @Valid @RequestBody Forma f) {
    formas.alterar(id, f.nome(), f.pontos());
    return formas.listar();
  }

  @Exige(EDITAR)
  @DeleteMapping("/criterios/{id}")
  List<FormasDePontuar.Forma> remover(@PathVariable long id) {
    formas.remover(id);
    return formas.listar();
  }
}
