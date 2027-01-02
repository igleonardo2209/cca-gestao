package br.com.cca.gestao.proximolivro;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.apoio.Cliente.Resposta;
import br.com.cca.gestao.apoio.ComTurma;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

/** Os mesmos casos de proximo-livro.spec.ts, da simulação que as telas usam. */
class ProximoLivroTest extends ComTurma {
  private static final String ROTA = "/api/proximo-livro";
  private static final String FOLHA = "/api/gerador/livros";
  private static final Map<String, Object> PAGO = pagamento(18990, " Mãe da Ana ", "PIX");

  private long turma;
  private long ana;
  private long bia;
  private Cliente s;

  @BeforeEach
  void preparar() {
    turma = turma("Canadá", ids.get(Cargo.PROFESSOR), "08:00", "09:00");
    noLivro(3);
    dono.sql("UPDATE livro SET paginas = 100 WHERE id IN (3, 4, 6)").update();
    bia = aluno("Bia Fictícia", turma);
    ana = aluno("Ana Fictícia", turma);
    s = como(Cargo.SECRETARIA);
  }

  @AfterEach
  void livrosComoEram() {
    dono.sql("UPDATE livro SET paginas = NULL").update();
  }

  /** O 3 é o Interchange 2, que continua no 4. */
  private void noLivro(long livro) {
    dono.sql("UPDATE turma_ciclo SET livro_id = ?, esquema_id = NULL WHERE turma_id = ?")
        .params(livro, turma)
        .update();
  }

  private void fez(int ate) {
    dono.sql("DELETE FROM aula").update();
    dono.sql(
            """
            INSERT INTO aula (turma_id, ciclo, data, conteudo, atividades, observacao, tarefa,
              paginas, por, em)
            VALUES (?, 1, ?, '', '', '', '', jsonb_build_object('de', 1, 'ate', ?::int), 'T', now())
            """)
        .params(turma, HOJE.minusDays(2), ate)
        .update();
  }

  private static Map<String, Object> pagamento(Object valor, String pagador, String forma) {
    return Map.of("valor", valor, "pagador", pagador, "forma", forma, "data", HOJE.toString());
  }

  private Resposta pedir(Cliente c, long aluno, long livro, Map<String, Object> pagamento) {
    return c.pedir(
        "POST", ROTA, Map.of("alunoId", aluno, "livroId", livro, "pagamento", pagamento));
  }

  private static Map<String, Object> correcao(long livro, Map<String, Object> pagamento) {
    return Map.of("livroId", livro, "pagamento", pagamento);
  }

  private static JsonNode certo(Resposta r) {
    assertThat(r.status()).as("" + r.corpo()).isEqualTo(200);
    return r.corpo();
  }

  private static List<String> resumo(JsonNode painel) {
    return painel
        .path("pedidos")
        .valueStream()
        .map(p ->
            p.path("aluno").asString().split(" ")[0]
                + " "
                + p.path("livro").asString()
                + (p.path("compra").isNull() ? "" : " pago"))
        .toList();
  }

  @Test
  void aTurmaEntraComOitentaPorCento() {
    fez(79);
    assertThat(certo(s.get(ROTA)).path("pedidos")).isEmpty();
    fez(80);
    JsonNode p = certo(s.get(ROTA));
    assertThat(resumo(p)).containsExactly("Ana Interchange 3", "Bia Interchange 3");
    JsonNode linha = p.path("pedidos").path(0);
    assertThat(linha.path("percentual").asDouble()).isEqualTo(80);
    assertThat(linha.path("livroAtual").asString()).isEqualTo("Interchange 2");
    assertThat(p.path("minimo").asInt()).isEqualTo(80);
    assertThat(p.path("semTotal")).isEmpty();
    // Quem saiu da turma ou está inativo não precisa do livro.
    dono.sql("UPDATE vinculo SET fim = ?, saida = 'RETIRADA' WHERE aluno_id = ?")
        .params(HOJE, bia)
        .update();
    assertThat(resumo(certo(s.get(ROTA)))).containsExactly("Ana Interchange 3");
    dono.sql("UPDATE aluno SET situacao = 'INATIVO' WHERE id = ?").param(ana).update();
    assertThat(certo(s.get(ROTA)).path("pedidos")).isEmpty();
  }

  @Test
  void oPedidoPagoPassaOAlunoParaLivroSolicitado() {
    fez(90);
    JsonNode p = certo(pedir(s, ana, 4, PAGO));
    assertThat(resumo(p)).containsExactly("Bia Interchange 3", "Ana Interchange 3 pago");
    JsonNode c = p.path("pedidos").path(1).path("compra");
    assertThat(c.path("valor").asInt()).isEqualTo(18990);
    assertThat(c.path("pagador").asString()).isEqualTo("Mãe da Ana");
    assertThat(c.path("forma").asString()).isEqualTo("PIX");
    assertThat(c.path("data").asString()).isEqualTo(HOJE.toString());
    assertThat(certo(s.get(ROTA + "/aluno/" + ana))).hasSize(1);
    assertThat(pedir(s, ana, 4, PAGO).codigo()).isEqualTo("livro_ja_solicitado");

    String um = ROTA + "/" + c.path("id").asLong();
    p = certo(s.pedir("PUT", um, correcao(4, pagamento(0, "Escola", "DINHEIRO"))));
    assertThat(p.path("pedidos").path(1).path("compra").path("valor").asInt()).isZero();
    assertThat(resumo(certo(s.pedir("DELETE", um, null))))
        .hasSize(2)
        .noneMatch(x -> x.contains("pago"));
    assertThat(s.pedir("DELETE", um, null).status()).isEqualTo(404);
    assertThat(s.pedir("PUT", um, correcao(4, PAGO)).status()).isEqualTo(404);
    assertThat(contar("auditoria WHERE registro_tipo = 'pedidoLivro' AND pessoa_id = " + ana))
        .isEqualTo(3);
    // Quem pagou não fica escrito na auditoria.
    assertThat(contar("auditoria WHERE auditoria::text LIKE '%Mãe da Ana%'")).isZero();
  }

  @Test
  void recusaLivroErradoEPagamentoIncompleto() {
    fez(90);
    for (long livro : List.of(3L, 9L, 21L, 999L))
      assertThat(pedir(s, ana, livro, PAGO).codigo()).as("" + livro).isEqualTo("dados_invalidos");
    assertThat(pedir(s, 999, 4, PAGO).codigo()).isEqualTo("dados_invalidos");
    Map<String, Object> futuro = new HashMap<>(PAGO);
    futuro.put("data", HOJE.plusDays(1).toString());
    Map<String, Object> semData = new HashMap<>(PAGO);
    semData.put("data", "");
    for (var errado :
        List.of(
            futuro,
            semData,
            pagamento(-1, "Ana", "PIX"),
            pagamento(1_000_001, "Ana", "PIX"),
            pagamento(100, " ", "PIX"),
            pagamento(100, "x".repeat(121), "PIX"),
            pagamento(100, "Ana", "CHEQUE")))
      assertThat(pedir(s, ana, 4, errado).codigo()).as("" + errado).isEqualTo("dados_invalidos");
    assertThat(contar("pedido_livro")).isZero();
    fez(50);
    assertThat(pedir(s, ana, 4, PAGO).codigo()).isEqualTo("dados_invalidos");
  }

  @Test
  void soSecretariaDirecaoEAdministrador() {
    fez(90);
    for (Cargo c : List.of(Cargo.PROFESSOR, Cargo.COORDENACAO)) {
      Cliente x = como(c);
      assertThat(x.get(ROTA).status()).isEqualTo(403);
      assertThat(x.get(ROTA + "/aluno/" + ana).status()).isEqualTo(403);
      assertThat(pedir(x, ana, 4, PAGO).status()).isEqualTo(403);
      assertThat(x.pedir("PUT", ROTA + "/1", correcao(4, PAGO)).status()).isEqualTo(403);
      assertThat(x.pedir("DELETE", ROTA + "/1", null).status()).isEqualTo(403);
    }
    assertThat(resumo(certo(como(Cargo.DIRECAO).get(ROTA)))).hasSize(2);
  }

  @Test
  void eOMesmoPedidoDaFolhaDoGerador() {
    fez(90);
    Map<String, Object> folha = Map.of("alunoId", ana, "livroId", 4, "chegada", "", "entrega", "");
    certo(s.pedir("POST", FOLHA, folha));
    // Só estar na folha não é ter pago.
    assertThat(resumo(certo(s.get(ROTA)))).hasSize(2).noneMatch(x -> x.contains("pago"));
    long id =
        certo(pedir(s, ana, 4, PAGO)).path("pedidos").path(1).path("compra").path("id").asLong();
    assertThat(contar("pedido_livro")).isEqualTo(1);

    String um = FOLHA + "/" + id;
    assertThat(s.pedir("DELETE", um, null).codigo()).isEqualTo("livro_pago");
    Map<String, Object> outro = new HashMap<>(folha);
    outro.put("alunoId", bia);
    assertThat(s.pedir("PUT", um, outro).codigo()).isEqualTo("livro_pago");
    Map<String, Object> chegou = new HashMap<>(folha);
    chegou.put("chegada", HOJE.toString());
    JsonNode r = certo(s.pedir("PUT", um, chegou));
    // O professor vê a folha: nada do pagamento vai nela.
    assertThat(r.path("pedidos").toString()).doesNotContain("18990", "Mãe da Ana", "PIX");
    assertThat(s.pedir("DELETE", ROTA + "/" + id, null).codigo()).isEqualTo("livro_chegou");
  }

  @Test
  void quemNaoPediuContinuaNaListaDepoisDaTroca() {
    dono.sql(
            """
            INSERT INTO turma_ciclo (turma_id, ciclo, livro_id, professor_id, esquema_id, inicio)
            SELECT turma_id, 2, 4, professor_id, esquema_id, ? FROM turma_ciclo WHERE turma_id = ?
            """)
        .params(HOJE, turma)
        .update();
    // O livro novo mal começou: falta só ele, não o seguinte.
    assertThat(resumo(certo(s.get(ROTA))))
        .containsExactly("Ana Interchange 3", "Bia Interchange 3");
    certo(pedir(s, ana, 4, PAGO));
    certo(pedir(s, bia, 4, PAGO));
    assertThat(resumo(certo(s.get(ROTA)))).hasSize(2).allMatch(x -> x.endsWith("pago"));
  }

  @Test
  void ultimoLivroDoCursoNaoPedeOutroEODeCriancaDeixaEscolher() {
    // O Passages 2 fecha o curso.
    noLivro(6);
    fez(95);
    assertThat(certo(s.get(ROTA)).path("pedidos")).isEmpty();

    long infantil =
        dono.sql(
                "SELECT id FROM livro WHERE publico = 'INFANTIL' AND proximo_id IS NULL AND"
                    + " disponivel ORDER BY id LIMIT 1")
            .query(Long.class)
            .single();
    noLivro(infantil);
    JsonNode p = certo(s.get(ROTA));
    assertThat(p.path("pedidos")).isEmpty();
    assertThat(p.path("semTotal").path(0).path("id").asLong()).isEqualTo(infantil);
    dono.sql("UPDATE livro SET paginas = 100 WHERE id = ?").param(infantil).update();
    JsonNode linha = certo(s.get(ROTA)).path("pedidos").path(0);
    assertThat(linha.path("livroId").isNull()).isTrue();
    assertThat(pedir(s, ana, infantil, PAGO).codigo()).isEqualTo("dados_invalidos");
    assertThat(resumo(certo(pedir(s, ana, 1, PAGO))))
        .containsExactly("Bia ", "Ana Interchange Intro pago");
  }

  @Test
  void quemFezNivelamentoPodeLevarOutroLivroDoMesmoIdioma() {
    fez(90);
    JsonNode opcoes = certo(s.get(ROTA + "/livros"));
    assertThat(opcoes.valueStream().map(o -> o.path("nome").asString()).toList())
        .contains("Interchange Intro", "Passages 1", "Espacio Joven A1")
        .doesNotContain("Livro a definir");
    assertThat(como(Cargo.PROFESSOR).get(ROTA + "/livros").status()).isEqualTo(403);

    JsonNode p = certo(pedir(s, ana, 5, PAGO));
    assertThat(resumo(p)).containsExactly("Bia Interchange 3", "Ana Passages 1 pago");
    String um = ROTA + "/" + p.path("pedidos").path(1).path("compra").path("id").asLong();
    p = certo(s.pedir("PUT", um, correcao(6, PAGO)));
    assertThat(resumo(p)).containsExactly("Bia Interchange 3", "Ana Passages 2 pago");
    // Nem o de outro idioma nem o que a turma já usa.
    for (long livro : List.of(3L, 9L, 21L))
      assertThat(s.pedir("PUT", um, correcao(livro, PAGO)).codigo()).isEqualTo("dados_invalidos");
    dono.sql("UPDATE pedido_livro SET chegada = current_date").update();
    assertThat(s.pedir("PUT", um, correcao(4, PAGO)).codigo()).isEqualTo("livro_chegou");
    assertThat(s.pedir("PUT", um, correcao(6, PAGO)).status()).isEqualTo(200);
  }

  @Test
  void doisPedidosAoMesmoTempoViramUmSo() throws Exception {
    fez(90);
    try (var juntos = Executors.newFixedThreadPool(2)) {
      Callable<Integer> um = () -> pedir(como(Cargo.SECRETARIA), ana, 4, PAGO).status();
      Callable<Integer> outro = () -> pedir(como(Cargo.DIRECAO), ana, 4, PAGO).status();
      List<Integer> r =
          juntos.invokeAll(List.of(um, outro)).stream().map(ProximoLivroTest::pronto).toList();
      assertThat(r).containsExactlyInAnyOrder(200, 409);
    }
    assertThat(contar("pedido_livro")).isEqualTo(1);
  }

  private static int pronto(java.util.concurrent.Future<Integer> f) {
    try {
      return f.get();
    } catch (Exception e) {
      throw new IllegalStateException(e);
    }
  }
}
