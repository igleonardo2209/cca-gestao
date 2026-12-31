package br.com.cca.gestao.avaliacoes.api;

import br.com.cca.gestao.avaliacoes.aplicacao.Fechamentos;
import br.com.cca.gestao.avaliacoes.dominio.Fechamento;
import br.com.cca.gestao.compartilhado.seguranca.Exige;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
class FechamentoController {
  private static final String VER = "avaliacoes:ver";
  private static final String FECHAMENTO = "/turmas/{chave}/fechamento";

  /**
   * @param livroId só ao confirmar o último livro infantil: para onde a turma vai
   * @param encerrar no mesmo caso, o curso acabou
   */
  record Passo(@NotNull Fechamento.Acao acao, Long livroId, Boolean encerrar) {}

  record Motivo(@NotNull @Size(max = 200) String motivo) {}

  private final Fechamentos fechamentos;

  FechamentoController(Fechamentos fechamentos) {
    this.fechamentos = fechamentos;
  }

  @Exige(VER)
  @GetMapping(FECHAMENTO)
  Fechamentos.Visto ver(@AuthenticationPrincipal UsuarioAtual quem, @PathVariable String chave) {
    return fechamentos.ver(chave, quem);
  }

  /** Cada etapa tem a própria permissão, conferida no serviço. */
  @Exige(VER)
  @PostMapping(FECHAMENTO)
  Fechamentos.Visto avancar(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable String chave,
      @Valid @RequestBody Passo p) {
    return fechamentos.avancar(
        chave,
        p.acao(),
        new Fechamentos.Destino(p.livroId(), Boolean.TRUE.equals(p.encerrar())),
        quem);
  }

  @Exige("notas:reabrir")
  @PostMapping(FECHAMENTO + "/reabrir")
  Fechamentos.Visto reabrir(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable String chave,
      @Valid @RequestBody Motivo m) {
    return fechamentos.reabrir(chave, m.motivo(), quem);
  }

  @Exige("turmas:ver")
  @GetMapping("/anos/{ano}")
  Fechamentos.DetalheAno ano(@AuthenticationPrincipal UsuarioAtual quem, @PathVariable int ano) {
    return fechamentos.ano(ano, quem);
  }
}
