package br.com.cca.gestao.planejamento;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.apoio.Cliente.Resposta;
import br.com.cca.gestao.apoio.ComTurma;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

class PlanejamentoTest extends ComTurma {
  private static final LocalDate AMANHA = HOJE.plusDays(1);

  private long turma;
  private long alheia;
  private long ana;
  private long outra;
  private Cliente p;
  private Cliente c;

  @BeforeEach
  void preparar() {
    outra = pessoa(Cargo.PROFESSOR, "outra");
    turma = turma("Um", ids.get(Cargo.PROFESSOR), "00:00", "23:59");
    alheia = turma("Dois", outra, "00:00", "23:59");
    // Aula também no domingo, para o teste valer em qualquer dia.
    dono.sql(
            "UPDATE turma SET horarios = horarios || "
                + "'[{\"dia\":7,\"inicio\":\"00:00\",\"fim\":\"23:59\"}]'::jsonb")
        .update();
    ana = aluno("Ana", turma);
    aluno("Bia", alheia);
    p = como(Cargo.PROFESSOR);
    c = como(Cargo.COORDENACAO);
  }

  private static String rota(long turma, LocalDate dia) {
    return "/api/turmas/" + turma + "/planos/" + dia;
  }

  private Resposta gravar(long turma, LocalDate dia, String conteudo, int vistos) {
    return p.pedir(
        "PUT",
        rota(turma, dia),
        Map.of(
            "conteudo",
            conteudo,
            "objetivos",
            "",
            "atividades",
            "",
            "material",
            "",
            "vistos",
            vistos));
  }

  private Resposta comentar(Cliente quem, LocalDate dia, String texto, boolean pedeAjuste) {
    return quem.pedir(
        "POST",
        rota(turma, dia) + "/comentarios",
        Map.of("texto", texto, "pedeAjuste", pedeAjuste));
  }

  private static String falha(Resposta r) {
    return r.status() == 200 ? "aceitou" : r.codigo();
  }

  private static List<String> faltam(Cliente quem) {
    return quem.get("/api/planejamento/pendencias")
        .corpo()
        .path("faltam")
        .valueStream()
        .flatMap(f ->
            f.path("datas").valueStream().map(d -> f.path("turma").asString() + " " + d.asString()))
        .toList();
  }

  private void dar(LocalDate dia, Integer de, Integer ate) {
    Map<String, Object> a = new HashMap<>();
    a.put(
        "presencas", List.of(Map.of("alunoId", ana, "situacao", "PRESENTE", "justificativa", "")));
    for (String x : List.of("conteudo", "atividades", "observacao", "tarefa")) a.put(x, "");
    a.put("tarefaPaginas", null);
    a.put("tarefaUnidade", null);
    a.put("paginas", de == null ? null : Map.of("de", de, "ate", ate));
    assertThat(falha(p.pedir("POST", "/api/turmas/" + turma + "/aulas/" + dia, a)))
        .isEqualTo("aceitou");
  }

  private JsonNode andamento() {
    return p.get("/api/turmas/" + turma + "/andamento").corpo();
  }

  private void total(Integer paginas) {
    dono.sql("UPDATE livro SET paginas = ? WHERE id = 4").param(paginas).update();
  }

  private Resposta meta(Cliente quem, Object paginas) {
    Map<String, Object> m = new HashMap<>();
    m.put("paginas", paginas);
    return quem.pedir("PUT", "/api/turmas/" + turma + "/meta", m);
  }

  @Test
  void aulaPlanejadaDeixaDeFaltarEApareceNaChamada() {
    assertThat(faltam(p)).hasSize(7).contains("Um " + HOJE, "Um " + HOJE.plusDays(6));
    assertThat(faltam(c)).hasSize(14);
    var r = gravar(turma, HOJE, " Unidade 3 ", 0).corpo();
    assertThat(r.path("situacao").asString()).isEqualTo("REGISTRADO");
    assertThat(r.path("plano").path("conteudo").asString()).isEqualTo("Unidade 3");
    assertThat(r.path("plano").path("situacao").asString()).isEqualTo("REGISTRADO");
    assertThat(r.path("proxima").asString()).isEqualTo(AMANHA.toString());
    assertThat(r.path("podeComentar").asBoolean()).isFalse();
    assertThat(p.get(rota(turma, HOJE)).corpo()).isEqualTo(r);
    assertThat(faltam(p)).hasSize(6).doesNotContain("Um " + HOJE);
    String aula = "/api/turmas/" + turma + "/aulas/" + HOJE;
    var chamada = p.get(aula).corpo();
    assertThat(chamada.path("planejado").path("conteudo").asString()).isEqualTo("Unidade 3");
    // O planejado não vira conteúdo dado.
    assertThat(chamada.path("conteudo").asString()).isEmpty();
    var proxima = p.get("/api/aulas/minhas").corpo().path("proxima");
    assertThat(proxima.path("planejada").asBoolean()).isTrue();
    // A Secretaria vê a aula, mas não o planejamento.
    Cliente s = como(Cargo.SECRETARIA);
    assertThat(s.get(aula).corpo().path("planejado").isNull()).isTrue();
    assertThat(s.get(rota(turma, HOJE)).status()).isEqualTo(403);
    assertThat(s.get("/api/planejamento/pendencias").status()).isEqualTo(403);
  }

  @Test
  void edicaoGuardaOTextoAnterior() {
    gravar(turma, HOJE, "A", 0);
    assertThat(falha(gravar(turma, HOJE, "A ", 0))).isEqualTo("plano_igual");
    assertThat(falha(gravar(turma, HOJE, " ", 0))).isEqualTo("dados_invalidos");
    assertThat(falha(gravar(turma, HOJE, "x".repeat(1001), 0))).isEqualTo("dados_invalidos");
    gravar(turma, HOJE, "B", 0);
    var edicoes = gravar(turma, HOJE, "C", 0).corpo().path("plano").path("edicoes");
    assertThat(edicoes).hasSize(2);
    assertThat(edicoes.get(0).path("antes").get(0).path("texto").asString()).isEqualTo("B");
    assertThat(edicoes.get(1).path("antes").get(0).path("campo").asString()).isEqualTo("conteudo");
  }

  @Test
  void pedidoDeAjusteSoEAtendidoPorQuemOLeu() {
    assertThat(falha(comentar(c, AMANHA, "Oi", false))).isEqualTo("sem_plano");
    gravar(turma, AMANHA, "A", 0);
    assertThat(comentar(p, AMANHA, "Oi", true).status()).isEqualTo(403);
    assertThat(falha(comentar(c, AMANHA, " ", true))).isEqualTo("dados_invalidos");
    assertThat(comentar(c, AMANHA, "Oi", false).corpo().path("situacao").asString())
        .isEqualTo("REGISTRADO");
    assertThat(comentar(c, AMANHA, "Mude", true).corpo().path("situacao").asString())
        .isEqualTo("AJUSTE_SOLICITADO");
    var ajustes = p.get("/api/planejamento/pendencias").corpo().path("ajustes");
    assertThat(ajustes).hasSize(1);
    assertThat(gravar(turma, AMANHA, "B", 1).corpo().path("situacao").asString())
        .isEqualTo("AJUSTE_SOLICITADO");
    assertThat(gravar(turma, AMANHA, "C", 2).corpo().path("situacao").asString())
        .isEqualTo("AJUSTADO");
    assertThat(p.get("/api/planejamento/pendencias").corpo().path("ajustes")).isEmpty();
  }

  @Test
  void cadaUmPlanejaOQueESeu() {
    String semana = "/api/planejamento?de=" + HOJE + "&ate=" + AMANHA;
    assertThat(p.get(semana).corpo()).hasSize(2);
    assertThat(c.get(semana).corpo()).hasSize(4);
    assertThat(falha(gravar(alheia, HOJE, "A", 0))).isEqualTo("nao_encontrado");
    // A coordenação comenta, mas não escreve.
    var plano =
        Map.of("conteudo", "A", "objetivos", "", "atividades", "", "material", "", "vistos", 0);
    assertThat(c.pedir("PUT", rota(turma, HOJE), plano).status()).isEqualTo(403);
    dono.sql(
            """
            INSERT INTO substituicao (turma_id, substituto_id, titular_id, inicio, fim, motivo, por)
            VALUES (?, ?, ?, ?, ?, 'Consulta', 'x')
            """)
        .params(alheia, ids.get(Cargo.PROFESSOR), outra, HOJE, AMANHA)
        .update();
    assertThat(falha(gravar(alheia, AMANHA, "A", 0))).isEqualTo("aceitou");
    assertThat(falha(gravar(alheia, AMANHA.plusDays(1), "A", 0))).isEqualTo("sem_permissao");
    assertThat(c.get(rota(alheia, AMANHA)).corpo().path("professor").asString())
        .isEqualTo("professor");
  }

  @Test
  void feriadoEForaDoAnoLetivoNaoCobramPlano() {
    feriado(HOJE, HOJE.plusDays(4));
    assertThat(faltam(p)).hasSize(2);
    assertThat(p.get(rota(turma, HOJE)).corpo().path("proxima").asString())
        .isEqualTo(HOJE.plusDays(5).toString());
    // Anos de um dia só, longe de hoje.
    dono.sql("UPDATE ano_letivo SET inicio = make_date(ano, ?, 1), fim = make_date(ano, ?, 28)")
        .params(HOJE.getMonthValue() <= 6 ? 11 : 3, HOJE.getMonthValue() <= 6 ? 11 : 3)
        .update();
    assertThat(faltam(p)).isEmpty();
    assertThat(falha(gravar(turma, HOJE, "A", 0))).isEqualTo("nao_encontrado");
    for (String q : List.of("", "?de=2026-01-01&ate=2026-12-31", "?de=2026-02-30&ate=2026-03-01"))
      assertThat(p.get("/api/planejamento" + q).status()).as(q).isEqualTo(400);
  }

  @Test
  void turmaEncerradaNaoRecebePlano() {
    gravar(turma, HOJE, "A", 0);
    dono.sql("UPDATE turma SET situacao = 'ENCERRADA' WHERE id = ?").param(turma).update();
    assertThat(falha(comentar(c, HOJE, "Oi", false))).isEqualTo("turma_encerrada");
    assertThat(c.get(rota(turma, HOJE)).corpo().path("podeComentar").asBoolean()).isFalse();
  }

  @Test
  void doisPlanosAoMesmoTempoViramUmSo() throws Exception {
    List<Callable<String>> l = new ArrayList<>();
    for (int i = 0; i < 6; i++) l.add(() -> falha(gravar(turma, HOJE, "Igual", 0)));
    List<String> r = new ArrayList<>();
    try (var e = Executors.newFixedThreadPool(6)) {
      for (var f : e.invokeAll(l)) r.add(f.get());
    }
    assertThat(r).containsOnlyOnce("aceitou").contains("plano_igual");
    assertThat(contar("plano")).isEqualTo(1);
  }

  @Test
  void somaPaginasMediaEBuracos() {
    total(100);
    dar(HOJE.minusDays(3), 1, 10);
    dar(HOJE.minusDays(2), 5, 14);
    dar(HOJE.minusDays(1), null, null);
    dar(HOJE, 21, 26);
    var r = andamento();
    assertThat(r.path("feitas").asInt()).isEqualTo(20);
    assertThat(r.path("faltam").asInt()).isEqualTo(80);
    assertThat(r.path("percentual").asDouble()).isEqualTo(20);
    // A aula sem páginas não derruba a média.
    assertThat(r.path("media").asDouble()).isBetween(6.6, 6.7);
    assertThat(r.path("trechos")).hasSize(2);
    assertThat(r.path("puladas").toString()).isEqualTo("[{\"de\":15,\"ate\":20}]");
    assertThat(r.path("aulas").get(0).path("quantidade").asInt()).isEqualTo(6);
    assertThat(r.path("previsao").path("aulas").asInt()).isEqualTo(12);
    // A aula de hoje já foi dada.
    assertThat(r.path("previsao").path("data").asString()).isEqualTo(HOJE.plusDays(12).toString());
    total(null);
    r = andamento();
    assertThat(r.path("total").isNull() && r.path("previsao").isNull()).isTrue();
    total(12);
    assertThat(andamento().path("feitas").asInt()).isEqualTo(12);
    assertThat(andamento().path("previsao").isNull()).isTrue();
  }

  @Test
  void previsaoPulaFeriadoEUsaAMetaSemPaginas() {
    total(100);
    assertThat(andamento().path("previsao").isNull()).isTrue();
    var r = meta(p, 50).corpo();
    assertThat(r.path("ritmo").isNull()).isTrue();
    assertThat(r.path("previsao").path("data").asString()).isEqualTo(AMANHA.toString());
    feriado(AMANHA, AMANHA.plusDays(1));
    assertThat(andamento().path("previsao").path("data").asString())
        .isEqualTo(HOJE.plusDays(3).toString());
    dar(HOJE, 1, 10);
    assertThat(andamento().path("ritmo").asString()).isEqualTo("ABAIXO");
    var aula = p.get("/api/turmas/" + turma + "/aulas/" + AMANHA).corpo();
    assertThat(aula.path("livroPaginas").path("meta").asInt()).isEqualTo(50);
  }

  @Test
  void quemDefineAMeta() {
    for (Object ruim : new Object[] {0, 101, -1, "x"})
      assertThat(meta(p, ruim).status()).as("" + ruim).isEqualTo(400);
    assertThat(meta(p, 5).status()).isEqualTo(200);
    meta(c, 5);
    assertThat(meta(c, null).corpo().path("meta").isNull()).isTrue();
    assertThat(meta(como(Cargo.SECRETARIA), 5).status()).isEqualTo(403);
    assertThat(meta(como("outra"), 5).status()).isEqualTo(404);
    // Repetir a mesma meta não entra no histórico.
    assertThat(
            dono.sql("SELECT tipo FROM movimento WHERE tipo LIKE 'META%' ORDER BY id")
                .query(String.class)
                .list())
        .containsExactly("META", "META_REMOVIDA");
    assertThat(p.get("/api/andamento").corpo()).hasSize(1);
    assertThat(c.get("/api/andamento").corpo()).hasSize(2);
    dono.sql("UPDATE turma SET situacao = 'ENCERRADA' WHERE id = ?").param(turma).update();
    assertThat(p.get("/api/andamento").corpo()).isEmpty();
    assertThat(p.get("/api/turmas/" + turma + "/andamento").status()).isEqualTo(404);
  }

  private void feriado(LocalDate de, LocalDate ate) {
    dono.sql(
            """
            INSERT INTO evento (tipo, titulo, descricao, inicio, fim, hora_inicio, hora_fim, geral,
              por, em)
            VALUES ('FERIADO', 'x', '', ?, ?, '', '', true, 'x', now())
            """)
        .params(de, ate)
        .update();
  }
}
