package br.com.cca.gestao.solicitacoes.api;

import br.com.cca.gestao.compartilhado.seguranca.Exige;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.solicitacoes.aplicacao.Solicitacoes;
import br.com.cca.gestao.solicitacoes.dominio.Solicitacao;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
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
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/solicitacoes")
class SolicitacoesController {
  private static final String VER = "solicitacoes:ver";

  record Pedido(
      @NotNull Solicitacao.Tipo tipo,
      @NotNull Solicitacao.Setor setor,
      Long livroId,
      @Size(max = 20) String prova,
      @Size(max = 200) String paginas,
      @Min(1) @Max(500) Integer copias,
      Long turmaId,
      @Size(max = 120) String assunto,
      @Size(max = 1000) String detalhe,
      String prazo,
      boolean urgente) {
    Solicitacao.Dados valor() {
      return new Solicitacao.Dados(
          tipo,
          setor,
          livroId,
          prova,
          limpo(paginas),
          copias,
          turmaId,
          limpo(assunto),
          limpo(detalhe),
          Datas.ler(prazo),
          urgente);
    }

    @Override
    public String toString() {
      return "Pedido[" + tipo + "]";
    }
  }

  record Mudanca(@NotNull Solicitacao.Situacao situacao, @Size(max = 1000) String texto) {
    @Override
    public String toString() {
      return "Mudanca[" + situacao + "]";
    }
  }

  record Mensagem(@NotNull @Size(max = 1000) String texto) {
    @Override
    public String toString() {
      return "Mensagem[…]";
    }
  }

  private final Solicitacoes solicitacoes;

  SolicitacoesController(Solicitacoes solicitacoes) {
    this.solicitacoes = solicitacoes;
  }

  private static String limpo(String texto) {
    return texto == null ? "" : texto.strip();
  }

  @Exige(VER)
  @GetMapping
  List<Solicitacoes.Vista> listar(@AuthenticationPrincipal UsuarioAtual quem) {
    return solicitacoes.listar(quem);
  }

  @Exige(VER)
  @GetMapping("/opcoes")
  Solicitacoes.Opcoes opcoes(@AuthenticationPrincipal UsuarioAtual quem) {
    return solicitacoes.opcoes(quem);
  }

  @Exige(VER)
  @GetMapping("/{id}")
  Solicitacoes.Vista ver(@AuthenticationPrincipal UsuarioAtual quem, @PathVariable long id) {
    return solicitacoes.ver(id, quem);
  }

  @Exige(VER)
  @PostMapping
  Solicitacoes.Vista pedir(
      @AuthenticationPrincipal UsuarioAtual quem, @Valid @RequestBody Pedido p) {
    return solicitacoes.pedir(p.valor(), quem);
  }

  @Exige(VER)
  @PutMapping("/{id}/situacao")
  Solicitacoes.Vista mudar(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @Valid @RequestBody Mudanca m) {
    return solicitacoes.mudar(id, m.situacao(), limpo(m.texto()), quem);
  }

  @Exige(VER)
  @PostMapping("/{id}/finalizar")
  Solicitacoes.Vista finalizar(@AuthenticationPrincipal UsuarioAtual quem, @PathVariable long id) {
    return solicitacoes.finalizar(id, quem);
  }

  @Exige(VER)
  @PostMapping("/{id}/mensagens")
  Solicitacoes.Vista escrever(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @Valid @RequestBody Mensagem m) {
    return solicitacoes.escrever(id, limpo(m.texto()), quem);
  }
}
