package br.com.cca.gestao.thematic.api;

import br.com.cca.gestao.compartilhado.seguranca.Exige;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.thematic.aplicacao.LeituraDasThematics;
import br.com.cca.gestao.thematic.aplicacao.Thematics;
import br.com.cca.gestao.thematic.dominio.Thematic;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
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
@RequestMapping("/api/thematic")
class ThematicController {
  private static final String VER = "thematic:ver";
  private static final String MARCAR = "thematic:marcar";

  record Item(@NotNull Long turmaId, @NotNull String data) {}

  record Novas(
      @NotNull @Size(max = 200) String tema,
      @NotNull @Size(max = 50) List<@NotNull String> provas,
      @NotNull @Size(max = 500) List<@NotNull @Valid Item> itens) {}

  record Dados(
      @NotNull String data,
      @NotNull @Size(max = 200) String tema,
      @NotNull @Size(max = 50) List<@NotNull String> provas) {}

  record Nota(
      @NotNull Long alunoId,
      @Size(max = 4) List<@NotNull BigDecimal> anterior,
      @Size(max = 4) List<@NotNull BigDecimal> valores) {}

  private final Thematics thematics;
  private final LeituraDasThematics leitura;

  ThematicController(Thematics thematics, LeituraDasThematics leitura) {
    this.thematics = thematics;
    this.leitura = leitura;
  }

  @Exige(VER)
  @GetMapping
  LeituraDasThematics.Painel painel(@AuthenticationPrincipal UsuarioAtual quem) {
    return leitura.painel(quem);
  }

  @Exige(MARCAR)
  @PostMapping
  Map<String, Object> marcar(
      @AuthenticationPrincipal UsuarioAtual quem, @Valid @RequestBody Novas n) {
    thematics.marcar(
        n.tema(),
        n.provas(),
        n.itens().stream()
            .map(i -> new Thematics.Item(i.turmaId(), Datas.obrigatoria(i.data())))
            .toList(),
        quem);
    return Map.of();
  }

  @Exige(MARCAR)
  @GetMapping("/dias/{data}")
  LeituraDasThematics.Dia dia(
      @AuthenticationPrincipal UsuarioAtual quem, @PathVariable String data) {
    return leitura.dia(Datas.obrigatoria(data), quem);
  }

  @Exige(VER)
  @GetMapping("/turmas/{id}")
  LeituraDasThematics.DaTurma daTurma(
      @AuthenticationPrincipal UsuarioAtual quem, @PathVariable long id) {
    return leitura.daTurma(id, quem);
  }

  @Exige(VER)
  @GetMapping("/{id}")
  LeituraDasThematics.Folha ver(@AuthenticationPrincipal UsuarioAtual quem, @PathVariable long id) {
    return leitura.folha(id, quem);
  }

  @Exige(MARCAR)
  @PutMapping("/{id}")
  LeituraDasThematics.Folha editar(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @Valid @RequestBody Dados d) {
    thematics.editar(
        id, new Thematic.Dados(Datas.obrigatoria(d.data()), d.tema(), d.provas()), quem);
    return leitura.folha(id, quem);
  }

  @Exige(MARCAR)
  @DeleteMapping("/{id}")
  Map<String, Object> excluir(@AuthenticationPrincipal UsuarioAtual quem, @PathVariable long id) {
    thematics.excluir(id, quem);
    return Map.of();
  }

  @Exige("notas:lancar")
  @PutMapping("/{id}/notas")
  LeituraDasThematics.Folha lancar(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @Valid @RequestBody @NotNull @Size(max = 200) List<@NotNull @Valid Nota> notas) {
    thematics.lancar(
        id,
        notas.stream()
            .map(n -> new Thematics.NotaEnviada(n.alunoId(), n.anterior(), n.valores()))
            .toList(),
        quem);
    return leitura.folha(id, quem);
  }
}
