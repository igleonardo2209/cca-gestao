package br.com.cca.gestao.thematic;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.apoio.Cliente.Resposta;
import br.com.cca.gestao.avaliacoes.ComNotas;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

class ThematicTest extends ComNotas {
  private static final String ROTA = "/api/thematic";
  private static final LocalDate ONTEM = HOJE.minusDays(1);
  private static final double[] TRES = {3, 3, 3, 3};

  private static Map<String, Object> item(long turma, LocalDate dia) {
    return Map.of("turmaId", turma, "data", dia.toString());
  }

  private static Resposta marcar(Cliente q, List<?> itens, String... provas) {
    return q.pedir(
        "POST", ROTA, Map.of("tema", " Heroes ", "provas", List.of(provas), "itens", itens));
  }

  private long nova(LocalDate dia, String... provas) {
    Resposta r = marcar(d, List.of(item(turma, dia)), provas);
    assertThat(r.status()).as(r.corpo().toString()).isEqualTo(200);
    return dono.sql("SELECT max(id) FROM thematic").query(Long.class).single();
  }

  private static Map<String, Object> dados(LocalDate dia, String tema, String... provas) {
    return Map.of("data", dia.toString(), "tema", tema, "provas", List.of(provas));
  }

  private static Resposta editar(Cliente q, long id, Map<String, Object> d) {
    return q.pedir("PUT", ROTA + "/" + id, d);
  }

  private static List<BigDecimal> lista(double[] v) {
    return v == null ? null : Arrays.stream(v).mapToObj(BigDecimal::valueOf).toList();
  }

  private static Resposta notas(Cliente q, long id, long aluno, double[] antes, double... depois) {
    Map<String, Object> n = new HashMap<>();
    n.put("alunoId", aluno);
    n.put("anterior", lista(antes));
    n.put("valores", lista(depois));
    return q.pedir("PUT", ROTA + "/" + id + "/notas", List.of(n));
  }

  private static double[] nada() {
    return null;
  }

  /** O que o boletim recebe da Thematic Class na prova; {@code null} sem nota. */
  private BigDecimal noBoletim(long aluno, int prova) {
    for (JsonNode k :
        d.get("/api/turmas/" + turma + "/boletins/" + aluno).corpo().path("criterios"))
      if (k.path("nome").asString().equals("Thematic Class")) {
        JsonNode v = k.path("notas").get(prova - 1).path("valor");
        return v.isNull() ? null : v.decimalValue();
      }
    throw new AssertionError("sem Thematic Class");
  }

  @Test
  void aSomaVaiParaTodasAsUnidadesEscolhidas() {
    long id = nova(ONTEM, "9-10", "7-8");
    var f = d.get(ROTA + "/" + id).corpo();
    assertThat(f.path("pontos").asInt()).isEqualTo(20);
    assertThat(f.path("thematic").path("tema").asString()).isEqualTo("Heroes");
    assertThat(f.path("thematic").path("provas").toString()).isEqualTo("[\"7-8\",\"9-10\"]");
    assertThat(f.path("champions").path("cada").asInt()).isEqualTo(5);
    f = notas(p, id, ana, nada(), 5, 4.5, 4, 3.25).corpo();
    assertThat(f.path("thematic").path("comNota").asInt()).isEqualTo(1);
    assertThat(f.path("thematic").path("alunos").asInt()).isEqualTo(2);
    assertThat(f.path("alunos").get(0).path("valores").toString()).isEqualTo("[5,4.5,4,3.25]");
    assertThat(f.path("alunos").get(1).path("valores").isNull()).isTrue();
    assertThat(noBoletim(ana, 4)).isEqualByComparingTo("16.75");
    assertThat(noBoletim(ana, 5)).isEqualByComparingTo("16.75");
    assertThat(noBoletim(ana, 6)).isNull();
    assertThat(noBoletim(beto, 4)).isNull();
    // Corrigir muda o boletim e fica no histórico.
    notas(p, id, ana, new double[] {5, 4.5, 4, 3.25}, 5, 5, 5, 5);
    assertThat(noBoletim(ana, 5)).isEqualByComparingTo("20");
    assertThat(contar("alteracao_nota WHERE de = 16.75 AND para = 20")).isEqualTo(2);
    assertThat(contar("auditoria WHERE registro_tipo = 'nota' AND pessoa_id = " + ana))
        .isEqualTo(4);
  }

  @Test
  void cadaCriterioValeUmQuartoDoQueOLivroDa() {
    long id = nova(ONTEM, "7-8");
    assertThat(codigo(notas(d, id, ana, nada(), 5.01, 5, 5, 5))).isEqualTo("dados_invalidos");
    assertThat(codigo(notas(d, id, ana, nada(), 1, 1, 1))).isEqualTo("dados_invalidos");
    assertThat(codigo(notas(d, id, ana, nada(), 1, 1, 1, -1))).isEqualTo("dados_invalidos");
    assertThat(codigo(notas(d, id, ana, nada(), 1, 1, 1, 0.123))).isEqualTo("dados_invalidos");
    assertThat(contar("avaliacao_turma")).isZero();
    // Guess What II dá 30: um quarto, com duas casas, é 7,5.
    dono.sql("DELETE FROM thematic").update();
    long guess =
        dono.sql("SELECT id FROM livro WHERE nome LIKE 'Guess What II'").query(Long.class).single();
    livro(guess, 1);
    id = nova(ONTEM, "6");
    assertThat(codigo(notas(d, id, ana, nada(), 7.51, 7, 7, 7))).isEqualTo("dados_invalidos");
    assertThat(codigo(notas(d, id, ana, nada(), 7.5, 7.5, 7.5, 7.5))).isEqualTo("aceitou");
    assertThat(noBoletim(ana, 6)).isEqualByComparingTo("30");
  }

  @Test
  void exigeUnidadeEDia() {
    assertThat(codigo(notas(d, nova(ONTEM), ana, nada(), TRES))).isEqualTo("thematic_sem_unidade");
    long id = nova(HOJE.plusDays(3), "7-8");
    assertThat(codigo(notas(d, id, ana, nada(), TRES))).isEqualTo("avaliacao_futura");
    assertThat(codigo(notas(d, id, 999, nada(), TRES))).isEqualTo("avaliacao_futura");
    assertThat(codigo(marcar(d, List.of(item(turma, HOJE)), "77"))).isEqualTo("dados_invalidos");
    var painel = d.get(ROTA).corpo();
    assertThat(painel.path("proximas").get(0).path("id").asLong()).isEqualTo(id);
    assertThat(painel.path("passadas")).hasSize(1);
  }

  @Test
  void duasNotasNaMesmaUnidadeDaoAMedia() {
    lancar(p, turma, 1, ana, "20", "20", "18", null, null);
    long id = nova(ONTEM, "1-2");
    var unidades = d.get(ROTA + "/" + id).corpo().path("unidades");
    assertThat(unidades).hasSize(8);
    assertThat(unidades.get(0).path("jaTemNota").asBoolean()).isTrue();
    assertThat(unidades.get(1).path("jaTemNota").asBoolean()).isFalse();
    notas(p, id, ana, nada(), 2, 2, 2, 2);
    assertThat(noBoletim(ana, 1)).isEqualByComparingTo("13");
    // A própria nota não conta como outra.
    long so = nova(ONTEM.minusDays(1), "3-4");
    notas(p, so, ana, nada(), 2, 2, 2, 2);
    unidades = d.get(ROTA + "/" + so).corpo().path("unidades");
    assertThat(unidades.get(1).path("jaTemNota").asBoolean()).isFalse();
  }

  @Test
  void aNotaSoMudaNaThematic() {
    long id = nova(ONTEM, "7-8");
    notas(p, id, ana, nada(), 2, 2, 2, 2);
    JsonNode a = null;
    for (JsonNode x : p.get(prova(turma, 4)).corpo().path("avaliacoes"))
      if (x.path("thematicId").asLong() == id) a = x;
    assertThat(a).isNotNull();
    assertThat(a.path("nome").asString()).isEqualTo("Thematic Class: Heroes");
    assertThat(a.path("data").asString()).isEqualTo(ONTEM.toString());
    long av = a.path("id").asLong();
    var l = List.of(nota(av, "Thematic Class", ana, "8", "9"));
    assertThat(codigo(p.pedir("PUT", prova(turma, 4), l))).isEqualTo("nota_da_thematic");
    String rota = prova(turma, 4) + "/avaliacoes/" + av;
    Map<String, Object> corpo =
        Map.of("criterio", "Thematic Class", "nome", "x", "descricao", "", "maximo", 20, "peso", 1);
    assertThat(codigo(p.pedir("DELETE", rota, null))).isEqualTo("nota_da_thematic");
    var comData = new HashMap<>(corpo);
    comData.put("data", ONTEM.toString());
    assertThat(codigo(p.pedir("PUT", rota, comData))).isEqualTo("nota_da_thematic");
  }

  @Test
  void mudarAUnidadeLevaANotaEApagarLimpaOBoletim() {
    long id = nova(ONTEM, "7-8");
    notas(p, id, ana, nada(), TRES);
    notas(p, id, beto, nada(), 1, 1, 1, 1);
    assertThat(codigo(editar(p, id, dados(ONTEM, "Music", "9-10")))).isEqualTo("aceitou");
    assertThat(noBoletim(ana, 4)).isNull();
    assertThat(noBoletim(ana, 5)).isEqualByComparingTo("12");
    assertThat(contar("avaliacao_turma WHERE nome = 'Thematic Class: Music'")).isEqualTo(1);
    assertThat(codigo(editar(p, id, dados(ONTEM, "", new String[0]))))
        .isEqualTo("thematic_com_notas");
    assertThat(codigo(editar(p, id, dados(HOJE.plusDays(1), "", "9-10"))))
        .isEqualTo("thematic_com_notas");
    assertThat(codigo(d.pedir("DELETE", ROTA + "/" + id, null))).isEqualTo("thematic_com_notas");
    notas(p, id, beto, new double[] {1, 1, 1, 1}, nada());
    assertThat(noBoletim(beto, 5)).isNull();
    assertThat(noBoletim(ana, 5)).isEqualByComparingTo("12");
    notas(p, id, ana, TRES, nada());
    assertThat(noBoletim(ana, 5)).isNull();
    assertThat(contar("avaliacao_turma")).isZero();
    assertThat(contar("thematic WHERE ciclo IS NULL AND pontos IS NULL")).isEqualTo(1);
    assertThat(codigo(d.pedir("DELETE", ROTA + "/" + id, null))).isEqualTo("aceitou");
  }

  @Test
  void naoPerdeRecuperacaoNemGravaPorCimaDeOutraPessoa() {
    long id = nova(ONTEM, "7-8");
    notas(p, id, ana, nada(), 1, 1, 1, 1);
    dono.sql("INSERT INTO nota SELECT avaliacao_id, aluno_id, 1, 15, data FROM nota").update();
    double[] um = {1, 1, 1, 1};
    assertThat(codigo(notas(p, id, ana, um, nada()))).isEqualTo("nota_com_recuperacao");
    assertThat(codigo(editar(p, id, dados(ONTEM, "", "9-10")))).isEqualTo("nota_com_recuperacao");
    var f = d.get(ROTA + "/" + id).corpo();
    assertThat(f.path("thematic").path("provas").toString()).isEqualTo("[\"7-8\"]");
    assertThat(f.path("thematic").path("comNota").asInt()).isEqualTo(1);
    assertThat(noBoletim(ana, 4)).isEqualByComparingTo("15");
    assertThat(codigo(notas(p, id, ana, nada(), um))).isEqualTo("conflito");
    assertThat(codigo(notas(p, id, 999, nada(), um))).isEqualTo("conflito");
  }

  @Test
  void aMesmaNotaAoMesmoTempoValeUmaVezSo() throws Exception {
    long id = nova(ONTEM, "7-8", "9-10");
    try (var juntos = Executors.newFixedThreadPool(3)) {
      List<Callable<String>> l =
          List.of(
              () -> codigo(notas(p, id, ana, nada(), TRES)),
              () -> codigo(notas(c, id, ana, nada(), 1, 1, 1, 1)),
              () -> codigo(notas(d, id, ana, nada(), 2, 2, 2, 2)));
      List<String> r = new java.util.ArrayList<>();
      for (var x : juntos.invokeAll(l)) r.add(x.get());
      assertThat(r).containsExactlyInAnyOrder("aceitou", "conflito", "conflito");
    }
    assertThat(contar("nota")).isEqualTo(2);
  }

  @Test
  void osPontosDoChampionsFicamNoValorDaPrimeiraNota() {
    long id = nova(ONTEM, "7-8", "9-10");
    // Uma vez por aluno, mesmo com duas unidades; zero em tudo é de quem não apresentou.
    notas(p, id, beto, nada(), 0, 0, 0, 0);
    var x = notas(p, id, ana, nada(), 1, 0, 0, 0).corpo().path("champions");
    assertThat(x.path("total").asInt()).isEqualTo(5);
    dono.sql("UPDATE criterio_champions SET pontos = 50 WHERE origem = 'THEMATIC'").update();
    x = notas(p, id, beto, new double[4], TRES).corpo().path("champions");
    assertThat(x.path("cada").asInt()).isEqualTo(5);
    assertThat(x.path("total").asInt()).isEqualTo(10);
    long depois = nova(HOJE.plusDays(1), "7-8");
    x = d.get(ROTA + "/" + depois).corpo().path("champions");
    assertThat(x.path("cada").asInt()).isEqualTo(50);
  }

  @Test
  void umDiaParaVariasTurmasApareceNoCalendario() {
    long dois = turma("Dois", outra, "10:00", "11:00");
    LocalDate dia = HOJE.plusDays(1);
    Cliente s = como(Cargo.SECRETARIA);
    assertThat(codigo(marcar(s, List.of(item(turma, dia), item(dois, dia))))).isEqualTo("aceitou");
    String rota = "/api/calendario?de=" + dia + "&ate=" + dia;
    assertThat(thematic(s, rota)).hasSize(1);
    assertThat(thematic(s, rota).getFirst().path("turmas")).hasSize(2);
    assertThat(thematic(p, rota).getFirst().path("turmas")).hasSize(1);
    assertThat(thematic(p, rota).getFirst().path("titulo").asString()).isEqualTo("Heroes");
    var ficha = s.get(ROTA + "/turmas/" + dois).corpo();
    assertThat(ficha.path("podeMarcar").asBoolean()).isTrue();
    assertThat(ficha.path("unidades")).hasSize(8);
    assertThat(ficha.path("lista").get(0).path("podeMudar").asBoolean()).isTrue();
    assertThat(ficha.path("lista").get(0).path("podeLancar").asBoolean()).isFalse();
  }

  private static List<JsonNode> thematic(Cliente q, String rota) {
    return q.get(rota)
        .corpo()
        .valueStream()
        .filter(e -> e.path("tipo").asString().equals("THEMATIC"))
        .toList();
  }

  @Test
  void recusaFeriadoRepetidaEUnidadeParaVariasSemMarcarNada() {
    long dois = turma("Dois", outra, "10:00", "11:00");
    LocalDate dia = HOJE.plusDays(1);
    marcar(d, List.of(item(dois, dia)));
    assertThat(codigo(marcar(d, List.of(item(turma, dia), item(dois, dia)))))
        .isEqualTo("thematic_repetida");
    LocalDate feriado = HOJE.plusDays(2);
    dono.sql(
            """
            INSERT INTO evento (tipo, titulo, descricao, inicio, fim, hora_inicio, hora_fim, geral, por, em)
            VALUES ('FERIADO', 'Feriado', '', ?, ?, '', '', true, 'x', now())
            """)
        .params(feriado, feriado)
        .update();
    assertThat(codigo(marcar(d, List.of(item(turma, feriado))))).isEqualTo("thematic_sem_aula");
    assertThat(codigo(marcar(d, List.of(item(turma, HOJE.plusYears(5))))))
        .isEqualTo("dados_invalidos");
    assertThat(codigo(marcar(d, List.of()))).isEqualTo("dados_invalidos");
    var igual = item(turma, ONTEM);
    assertThat(codigo(marcar(d, List.of(igual, igual)))).isEqualTo("dados_invalidos");
    assertThat(codigo(marcar(d, List.of(igual, item(dois, ONTEM)), "1-2")))
        .isEqualTo("dados_invalidos");
    assertThat(contar("thematic")).isEqualTo(1);
    // Domingo não tem aula nas turmas de teste.
    var oDia = d.get(ROTA + "/dias/" + dia).corpo();
    boolean domingo = dia.getDayOfWeek().getValue() == 7;
    assertThat(oDia.path("jaMarcadas")).hasSize(domingo ? 0 : 1);
    assertThat(oDia.path("turmaIds")).hasSize(domingo ? 0 : 1);
    assertThat(d.get(ROTA + "/dias/" + feriado).corpo().path("turmaIds")).isEmpty();
    assertThat(d.get(ROTA + "/dias/31-12").codigo()).isEqualTo("dados_invalidos");
  }

  @Test
  void quemAlcanca() {
    long dois = turma("Dois", outra, "10:00", "11:00");
    long minha = nova(HOJE.plusDays(1));
    marcar(d, List.of(item(dois, ONTEM), item(dois, HOJE.plusDays(1))));
    long alheia =
        dono.sql("SELECT max(id) FROM thematic WHERE turma_id = ?")
            .param(dois)
            .query(Long.class)
            .single();
    var painel = p.get(ROTA).corpo();
    assertThat(painel.path("turmas")).hasSize(1);
    assertThat(painel.path("proximas").get(0).path("id").asLong()).isEqualTo(minha);
    assertThat(painel.path("passadas")).isEmpty();
    for (Resposta r :
        List.of(
            p.get(ROTA + "/" + alheia),
            p.get(ROTA + "/turmas/" + dois),
            editar(p, alheia, dados(ONTEM, "")),
            notas(p, alheia, ana, nada(), TRES),
            p.pedir("DELETE", ROTA + "/" + alheia, null),
            marcar(p, List.of(item(dois, HOJE))))) assertThat(r.status()).isEqualTo(404);
    // O professor muda o dia nas próprias turmas.
    var f = editar(p, minha, dados(ONTEM, "Food", "7-8")).corpo().path("thematic");
    assertThat(f.path("podeLancar").asBoolean()).isTrue();
    Cliente s = como(Cargo.SECRETARIA);
    assertThat(s.get(ROTA + "/" + minha).corpo().path("thematic").path("podeLancar").asBoolean())
        .isFalse();
    assertThat(notas(s, minha, ana, nada(), TRES).status()).isEqualTo(403);
    notas(p, minha, ana, nada(), TRES);
    // Com nota, a secretaria não muda: mexeria no boletim.
    assertThat(editar(s, minha, dados(ONTEM, "x", "7-8")).status()).isEqualTo(403);
  }

  @Test
  void livroFechadoNaoRecebeNemPerdeNota() {
    long id = nova(ONTEM, "7-8");
    notas(p, id, ana, nada(), TRES);
    dono.sql(
            """
            INSERT INTO fechamento (turma_id, ciclo, finalizada_por, finalizada_em, reaberta, conferir, antes)
            VALUES (?, 1, 'x', now(), false, '[]', '{}')
            """)
        .param(turma)
        .update();
    assertThat(codigo(notas(p, id, ana, TRES, 1, 1, 1, 1))).isEqualTo("turma_finalizada");
    assertThat(codigo(editar(d, id, dados(ONTEM, "x", "7-8")))).isEqualTo("turma_finalizada");
    var f = p.get(ROTA + "/" + id).corpo().path("thematic");
    assertThat(f.path("podeLancar").asBoolean()).isFalse();
    assertThat(f.path("podeMudar").asBoolean()).isFalse();
  }

  @Test
  void aNotaFicaNoLivroEmQueFoiDada() {
    long id = nova(ONTEM, "7-8");
    notas(p, id, ana, nada(), TRES);
    long semNota = nova(ONTEM.minusDays(1));
    String livro = d.get(ROTA + "/" + id).corpo().path("thematic").path("livro").asString();
    dono.sql(
            """
            UPDATE turma_ciclo SET fim = '%s';
            INSERT INTO turma_ciclo (turma_id, ciclo, livro_id, professor_id, inicio)
              SELECT turma_id, 2, 5, professor_id, fim FROM turma_ciclo;
            """
                .formatted(HOJE.minusDays(10)))
        .update();
    var f = d.get(ROTA + "/" + id).corpo().path("thematic");
    assertThat(f.path("livro").asString()).isEqualTo(livro);
    assertThat(d.get(ROTA + "/" + semNota).corpo().path("thematic").path("livro").asString())
        .isNotEqualTo(livro);
    assertThat(codigo(notas(d, id, ana, TRES, 1, 1, 1, 1))).isEqualTo("turma_encerrada");
  }

  @Test
  void entraNaCopiaDosDados() {
    notas(p, nova(ONTEM, "7-8"), ana, nada(), 5, 4.5, 4, 3.25);
    var copia = d.pedir("POST", "/api/lgpd/exportacao", Map.of("tipo", "alunos", "id", ana));
    assertThat(copia.corpo().toString()).contains("Heroes").contains("4.5");
  }
}
