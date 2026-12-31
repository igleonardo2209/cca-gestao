package br.com.cca.gestao.calendario.api;

import br.com.cca.gestao.calendario.aplicacao.Calendario;
import br.com.cca.gestao.calendario.dominio.Evento;
import br.com.cca.gestao.compartilhado.seguranca.Exige;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Map;
import java.util.Set;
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
@RequestMapping("/api")
class CalendarioController {
  private static final String VER = "calendario:ver";
  private static final String EDITAR = "calendario:editar";
  private static final String HORA = "(([01]\\d|2[0-3]):[0-5]\\d)?";

  /**
   * @param anexoIds recusado até o módulo de anexos existir: aceitar calado perderia o arquivo
   */
  record Dados(
      @NotNull Evento.Tipo tipo,
      @NotNull @Size(max = 120) String titulo,
      @NotNull @Size(max = 2000) String descricao,
      @NotNull String inicio,
      @NotNull String fim,
      @NotNull @Pattern(regexp = HORA) String horaInicio,
      @NotNull @Pattern(regexp = HORA) String horaFim,
      @NotNull @Size(max = 500) List<@NotNull Long> turmaIds,
      @Size(max = 0) List<Long> anexoIds) {
    Evento.Dados valor() {
      return new Evento.Dados(
          tipo,
          titulo,
          descricao,
          Datas.obrigatoria(inicio),
          Datas.obrigatoria(fim),
          horaInicio,
          horaFim,
          Set.copyOf(turmaIds));
    }
  }

  private final Calendario calendario;

  CalendarioController(Calendario calendario) {
    this.calendario = calendario;
  }

  @Exige(VER)
  @GetMapping("/calendario")
  List<Calendario.Visto> entre(
      @AuthenticationPrincipal UsuarioAtual quem,
      @RequestParam(required = false) String de,
      @RequestParam(required = false) String ate) {
    return calendario.entre(Datas.obrigatoria(de), Datas.obrigatoria(ate), quem);
  }

  @Exige(VER)
  @GetMapping("/eventos/{id}")
  Calendario.Visto ver(@AuthenticationPrincipal UsuarioAtual quem, @PathVariable long id) {
    return calendario.ver(id, quem);
  }

  @Exige(EDITAR)
  @PostMapping("/eventos")
  Calendario.Visto criar(@AuthenticationPrincipal UsuarioAtual quem, @Valid @RequestBody Dados d) {
    return calendario.criar(d.valor(), quem);
  }

  @Exige(EDITAR)
  @PutMapping("/eventos/{id}")
  Calendario.Visto alterar(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @Valid @RequestBody Dados d) {
    return calendario.alterar(id, d.valor(), quem);
  }

  @Exige(EDITAR)
  @DeleteMapping("/eventos/{id}")
  Map<String, Object> excluir(@AuthenticationPrincipal UsuarioAtual quem, @PathVariable long id) {
    calendario.excluir(id, quem);
    return Map.of();
  }
}
