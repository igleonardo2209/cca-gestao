package br.com.cca.gestao.avaliacoes.api;

import br.com.cca.gestao.avaliacoes.aplicacao.Boletins;
import br.com.cca.gestao.avaliacoes.aplicacao.LancamentoDeNotas;
import br.com.cca.gestao.avaliacoes.aplicacao.LancamentoDeNotas.NotaEnviada;
import br.com.cca.gestao.avaliacoes.aplicacao.LeituraDeNotas;
import br.com.cca.gestao.avaliacoes.aplicacao.LeituraDeNotas.Lancamento;
import br.com.cca.gestao.avaliacoes.dominio.AvaliacaoDaTurma;
import br.com.cca.gestao.compartilhado.seguranca.Exige;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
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

/** {@code chave}: "3" é o livro atual da turma 3 e "3-1", o primeiro que ela fez. */
@RestController
@RequestMapping("/api")
class NotasController {
  private static final String VER = "avaliacoes:ver";
  private static final String LANCAR = "notas:lancar";
  private static final String OBSERVAR = "boletim:observar";
  private static final String PROVA = "/turmas/{chave}/notas/{n}";
  private static final String BOLETIM = "/turmas/{chave}/boletins/{alunoId}";

  record Enviada(
      Long avaliacaoId,
      @NotNull @Size(max = 100) String criterio,
      @NotNull Long alunoId,
      @Digits(integer = 4, fraction = 2) BigDecimal anterior,
      @Digits(integer = 4, fraction = 2) BigDecimal valor) {}

  record Recuperacao(
      @NotNull Long avaliacaoId,
      @NotNull Long alunoId,
      @NotNull @Digits(integer = 4, fraction = 2) BigDecimal valor,
      @NotNull String data) {}

  record Avaliacao(
      @NotNull @Size(max = 100) String criterio,
      @NotNull @Size(max = 100) String nome,
      @NotNull @Size(max = 500) String descricao,
      String data,
      @NotNull @Digits(integer = 4, fraction = 2) BigDecimal maximo,
      @NotNull @Digits(integer = 3, fraction = 2) BigDecimal peso,
      Boolean padrao) {
    AvaliacaoDaTurma.Dados dados() {
      return new AvaliacaoDaTurma.Dados(criterio, nome, descricao, Datas.ler(data), maximo, peso);
    }
  }

  record Parte(
      @NotNull @Size(max = 100) String criterio,
      @NotNull @Digits(integer = 3, fraction = 2) BigDecimal pontos) {}

  record Observacao(@NotNull @Size(max = 500) String texto) {}

  private final LeituraDeNotas leitura;
  private final LancamentoDeNotas lancamento;
  private final Boletins boletins;

  NotasController(LeituraDeNotas leitura, LancamentoDeNotas lancamento, Boletins boletins) {
    this.leitura = leitura;
    this.lancamento = lancamento;
    this.boletins = boletins;
  }

  @Exige(VER)
  @GetMapping("/notas")
  LeituraDeNotas.Painel painel(@AuthenticationPrincipal UsuarioAtual quem) {
    return leitura.painel(quem);
  }

  @Exige(VER)
  @GetMapping("/turmas/{chave}/notas")
  LeituraDeNotas.Grade grade(
      @AuthenticationPrincipal UsuarioAtual quem, @PathVariable String chave) {
    return leitura.grade(chave, quem);
  }

  @Exige(VER)
  @GetMapping(PROVA)
  Lancamento prova(
      @AuthenticationPrincipal UsuarioAtual quem, @PathVariable String chave, @PathVariable int n) {
    return leitura.lancamento(chave, n, quem);
  }

  @Exige(LANCAR)
  @PutMapping(PROVA)
  Lancamento lancar(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable String chave,
      @PathVariable int n,
      @RequestBody @NotNull @Size(max = 2000) List<@NotNull @Valid Enviada> notas) {
    return lancamento.lancar(
        chave,
        n,
        notas.stream()
            .map(e ->
                new NotaEnviada(
                    e.avaliacaoId(), e.criterio(), e.alunoId(), e.anterior(), e.valor()))
            .toList(),
        quem);
  }

  @Exige(LANCAR)
  @PutMapping(PROVA + "/divisao")
  Lancamento dividir(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable String chave,
      @PathVariable int n,
      @RequestBody @NotNull @Size(max = 50) List<@NotNull @Valid Parte> partes) {
    return lancamento.dividir(
        chave,
        n,
        partes.stream().map(p -> new LeituraDeNotas.Parte(p.criterio(), p.pontos())).toList(),
        quem);
  }

  @Exige(LANCAR)
  @PostMapping(PROVA + "/recuperacoes")
  Lancamento recuperar(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable String chave,
      @PathVariable int n,
      @Valid @RequestBody Recuperacao r) {
    return lancamento.recuperar(
        chave, n, r.avaliacaoId(), r.alunoId(), r.valor(), Datas.obrigatoria(r.data()), quem);
  }

  @Exige(LANCAR)
  @DeleteMapping(PROVA + "/recuperacoes/{avaliacaoId}/{alunoId}")
  Lancamento desfazer(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable String chave,
      @PathVariable int n,
      @PathVariable long avaliacaoId,
      @PathVariable long alunoId) {
    return lancamento.desfazer(chave, n, avaliacaoId, alunoId, quem);
  }

  @Exige(LANCAR)
  @PostMapping(PROVA + "/avaliacoes")
  Lancamento criar(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable String chave,
      @PathVariable int n,
      @Valid @RequestBody Avaliacao a) {
    return lancamento.criar(chave, n, a.dados(), Boolean.TRUE.equals(a.padrao()), quem);
  }

  @Exige(LANCAR)
  @PutMapping(PROVA + "/avaliacoes/{id}")
  Lancamento editar(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable String chave,
      @PathVariable int n,
      @PathVariable long id,
      @Valid @RequestBody Avaliacao a) {
    return lancamento.editar(chave, n, id, a.dados(), quem);
  }

  @Exige(LANCAR)
  @DeleteMapping(PROVA + "/avaliacoes/{id}")
  Lancamento excluir(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable String chave,
      @PathVariable int n,
      @PathVariable long id) {
    return lancamento.excluir(chave, n, id, quem);
  }

  @Exige(VER)
  @GetMapping(BOLETIM)
  Boletins.Boletim boletim(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable String chave,
      @PathVariable long alunoId) {
    return boletins.ver(chave, alunoId, quem);
  }

  @Exige(OBSERVAR)
  @PostMapping(BOLETIM + "/observacoes")
  Boletins.Boletim observar(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable String chave,
      @PathVariable long alunoId,
      @Valid @RequestBody Observacao o) {
    return boletins.observar(chave, alunoId, o.texto(), quem);
  }

  @Exige(OBSERVAR)
  @DeleteMapping(BOLETIM + "/observacoes/{id}")
  Boletins.Boletim retirar(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable String chave,
      @PathVariable long alunoId,
      @PathVariable long id) {
    return boletins.retirar(chave, alunoId, id, quem);
  }
}
