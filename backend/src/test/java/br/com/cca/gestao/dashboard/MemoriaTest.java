package br.com.cca.gestao.dashboard;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.avaliacoes.ComNotas;
import br.com.cca.gestao.compartilhado.memoria.Memoria;
import br.com.cca.gestao.compartilhado.seguranca.Alcance;
import br.com.cca.gestao.compartilhado.seguranca.Aparelho;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;

/** As contas guardadas nunca mostram número antigo nem o que é de outra pessoa. */
class MemoriaTest extends ComNotas {
  @Autowired private Memoria memoria;
  @Autowired private JdbcClient conexao;

  private static UsuarioAtual pessoa(long id, Alcance alcance) {
    return new UsuarioAtual(
        id, id, "x", Cargo.PROFESSOR, Map.of("avaliacoes:ver", alcance), false, 1, (Aparelho) null);
  }

  private int conta(UsuarioAtual quem, Object filtro, AtomicInteger vezes) {
    return memoria.de("teste", quem, filtro, vezes::incrementAndGet);
  }

  @Test
  void gravarPelasTelasApareceNaHora() {
    completar(p, turma, ana, BOAS);
    // Falta a nota do outro aluno.
    assertThat(d.get("/api/riscos").corpo()).hasSize(1);
    assertThat(p.get("/api/riscos").corpo()).hasSize(1);
    assertThat(d.get("/api/painel").corpo().path("numeros").path("emRisco").asInt()).isEqualTo(1);
    completar(p, turma, beto, BOAS);
    assertThat(d.get("/api/riscos").corpo()).isEmpty();
    assertThat(p.get("/api/riscos").corpo()).isEmpty();
    assertThat(d.get("/api/painel").corpo().path("numeros").path("emRisco").asInt()).isZero();
  }

  /** Sem isto, as consultas da escola toda ficam lentas depois de alguns usos (D130). */
  @Test
  void oBancoMontaOPlanoParaCadaConsulta() {
    assertThat(conexao.sql("SHOW plan_cache_mode").query(String.class).single())
        .isEqualTo("force_custom_plan");
  }

  @Test
  void entrarEConsultarNaoDescartam() {
    AtomicInteger vezes = new AtomicInteger();
    var quem = pessoa(1, Alcance.TODOS);
    conta(quem, "", vezes);
    Cliente outro = como(Cargo.SECRETARIA);
    int antes = conta(quem, "", vezes);
    for (String r : new String[] {"/api/sessao", "/api/notificacoes", "/api/alunos", "/api/painel"})
      assertThat(outro.get(r).status()).isEqualTo(200);
    assertThat(conta(quem, "", vezes)).isEqualTo(antes);
  }

  @Test
  void separaPorAlcancePessoaEFiltro() {
    AtomicInteger vezes = new AtomicInteger();
    assertThat(conta(pessoa(1, Alcance.TODOS), "", vezes)).isEqualTo(1);
    assertThat(conta(pessoa(2, Alcance.TODOS), "", vezes)).isEqualTo(1);
    assertThat(conta(pessoa(2, Alcance.TODOS), "outro", vezes)).isEqualTo(2);
    assertThat(conta(pessoa(1, Alcance.PROPRIAS_TURMAS), "", vezes)).isEqualTo(3);
    assertThat(conta(pessoa(2, Alcance.PROPRIAS_TURMAS), "", vezes)).isEqualTo(4);
    assertThat(conta(pessoa(1, Alcance.PROPRIAS_TURMAS), "", vezes)).isEqualTo(3);
    memoria.esquecer();
    assertThat(conta(pessoa(1, Alcance.TODOS), "", vezes)).isEqualTo(5);
  }

  @Test
  void muitosJuntosCalculamUmaVezEQuemGravaNoMeioVence() {
    AtomicInteger vezes = new AtomicInteger();
    var quem = pessoa(1, Alcance.TODOS);
    List<CompletableFuture<Integer>> l = new ArrayList<>();
    for (int i = 0; i < 20; i++)
      l.add(
          CompletableFuture.supplyAsync(
              () ->
                  memoria.de(
                      "junto",
                      quem,
                      "",
                      () -> {
                        dormir();
                        return vezes.incrementAndGet();
                      }),
              Thread::startVirtualThread));
    l.forEach(f -> assertThat(f.join()).isEqualTo(1));
    int velho =
        memoria.de(
            "meio",
            quem,
            "",
            () -> {
              memoria.esquecer();
              return vezes.incrementAndGet();
            });
    assertThat(memoria.<Integer>de("meio", quem, "", vezes::incrementAndGet)).isGreaterThan(velho);
  }

  private static void dormir() {
    try {
      Thread.sleep(200);
    } catch (InterruptedException e) {
      throw new IllegalStateException(e);
    }
  }
}
