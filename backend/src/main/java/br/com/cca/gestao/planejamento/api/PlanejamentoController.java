package br.com.cca.gestao.planejamento.api;

import br.com.cca.gestao.compartilhado.seguranca.Exige;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.planejamento.aplicacao.Andamentos;
import br.com.cca.gestao.planejamento.aplicacao.Planejamento;
import br.com.cca.gestao.planejamento.aplicacao.Planejamento.PlanoDaAula;
import br.com.cca.gestao.planejamento.dominio.Plano;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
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
class PlanejamentoController {
  private static final String VER = "planejamento:ver";
  private static final String PLANO = "/turmas/{id}/planos/{data}";
  private static final int TEXTO = 1000;

  /**
   * @param vistos quantos comentários a pessoa viu
   */
  record Enviado(
      @NotNull @Size(max = TEXTO) String conteudo,
      @NotNull @Size(max = TEXTO) String objetivos,
      @NotNull @Size(max = TEXTO) String atividades,
      @NotNull @Size(max = TEXTO) String material,
      @NotNull Integer vistos) {}

  record Comentario(@NotNull @Size(max = TEXTO) String texto, @NotNull Boolean pedeAjuste) {}

  record Meta(Integer paginas) {}

  private final Planejamento planejamento;
  private final Andamentos andamentos;

  PlanejamentoController(Planejamento planejamento, Andamentos andamentos) {
    this.planejamento = planejamento;
    this.andamentos = andamentos;
  }

  @Exige(VER)
  @GetMapping("/planejamento")
  List<Planejamento.AulaPlanejada> entre(
      @AuthenticationPrincipal UsuarioAtual quem,
      @RequestParam(required = false) String de,
      @RequestParam(required = false) String ate) {
    return planejamento.entre(Datas.obrigatoria(de), Datas.obrigatoria(ate), quem);
  }

  @Exige(VER)
  @GetMapping("/planejamento/pendencias")
  Planejamento.Pendencias pendencias(@AuthenticationPrincipal UsuarioAtual quem) {
    return planejamento.pendencias(quem);
  }

  @Exige(VER)
  @GetMapping(PLANO)
  PlanoDaAula ver(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @PathVariable String data) {
    return planejamento.ver(id, data, quem);
  }

  @Exige("planejamento:editar")
  @PutMapping(PLANO)
  PlanoDaAula gravar(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @PathVariable String data,
      @Valid @RequestBody Enviado e) {
    return planejamento.gravar(
        id,
        data,
        new Plano.Dados(e.conteudo(), e.objetivos(), e.atividades(), e.material()),
        e.vistos(),
        quem);
  }

  @Exige("planejamento:comentar")
  @PostMapping(PLANO + "/comentarios")
  PlanoDaAula comentar(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @PathVariable String data,
      @Valid @RequestBody Comentario c) {
    return planejamento.comentar(id, data, c.texto(), c.pedeAjuste(), quem);
  }

  @Exige("turmas:ver")
  @GetMapping("/andamento")
  List<Andamentos.Resumo> andamento(@AuthenticationPrincipal UsuarioAtual quem) {
    return andamentos.listar(quem);
  }

  @Exige("turmas:ver")
  @GetMapping("/turmas/{id}/andamento")
  Andamentos.Detalhe andamento(@AuthenticationPrincipal UsuarioAtual quem, @PathVariable long id) {
    return andamentos.ver(id, quem);
  }

  @Exige("meta:editar")
  @PutMapping("/turmas/{id}/meta")
  Andamentos.Detalhe mudarMeta(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @Valid @RequestBody Meta m) {
    return andamentos.mudarMeta(id, m.paginas(), quem);
  }
}
