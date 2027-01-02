package br.com.cca.gestao.paineis.api;

import br.com.cca.gestao.compartilhado.seguranca.Exige;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.paineis.aplicacao.ControleDaTv;
import br.com.cca.gestao.paineis.aplicacao.TelaDaTv;
import br.com.cca.gestao.paineis.dominio.AjusteTv;
import br.com.cca.gestao.paineis.dominio.AvisoTv;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.http.MediaType;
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
@RequestMapping("/api/tv")
class PaineisController {
  private static final String VER = "tv:ver";
  private static final String EDITAR = "tv:editar";

  record Ajustes(
      @NotNull Boolean aniversariantes,
      @NotNull Boolean avisos,
      @NotNull Boolean champions,
      @NotNull Boolean eventos,
      @NotNull Boolean idade,
      @NotNull Integer segundos) {}

  record Aviso(@NotNull @Size(max = 1000) String texto, @NotNull String inicio, String fim) {
    AvisoTv.Dados valor() {
      return new AvisoTv.Dados(texto, Datas.obrigatoria(inicio), Datas.ler(fim));
    }
  }

  private final TelaDaTv tela;
  private final ControleDaTv controle;

  PaineisController(TelaDaTv tela, ControleDaTv controle) {
    this.tela = tela;
    this.controle = controle;
  }

  @Exige(value = VER, naTv = true)
  @GetMapping
  TelaDaTv.Tela tela(@AuthenticationPrincipal UsuarioAtual quem) {
    return tela.ver(quem);
  }

  @Exige(value = VER, naTv = true)
  @GetMapping(value = "/fotos/{dono}/{id}", produces = MediaType.IMAGE_JPEG_VALUE)
  byte[] foto(@PathVariable String dono, @PathVariable long id) {
    return tela.foto(dono, id);
  }

  @Exige(VER)
  @GetMapping("/controle")
  ControleDaTv.Controle controle() {
    return controle.ver();
  }

  @Exige(EDITAR)
  @PutMapping("/ajustes")
  ControleDaTv.Controle ajustar(@Valid @RequestBody Ajustes a) {
    controle.ajustar(
        new AjusteTv.Dados(
            a.aniversariantes(), a.avisos(), a.champions(), a.eventos(), a.idade(), a.segundos()));
    return controle.ver();
  }

  @Exige(EDITAR)
  @PostMapping("/avisos")
  ControleDaTv.Controle escrever(
      @AuthenticationPrincipal UsuarioAtual quem, @Valid @RequestBody Aviso a) {
    controle.escrever(a.valor(), quem);
    return controle.ver();
  }

  @Exige(EDITAR)
  @PutMapping("/avisos/{id}")
  ControleDaTv.Controle corrigir(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @Valid @RequestBody Aviso a) {
    controle.corrigir(id, a.valor(), quem);
    return controle.ver();
  }

  @Exige(EDITAR)
  @DeleteMapping("/avisos/{id}")
  ControleDaTv.Controle apagar(@PathVariable long id) {
    controle.apagar(id);
    return controle.ver();
  }
}
