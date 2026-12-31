package br.com.cca.gestao.champions;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.apoio.Cliente.Resposta;
import br.com.cca.gestao.avaliacoes.ComNotas;
import br.com.cca.gestao.champions.aplicacao.Pontuacao;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import tools.jackson.databind.JsonNode;

class ChampionsTest extends ComNotas {
  private static final String ROTA = "/api/champions";
  private static final LocalDate SEMANA = HOJE.minusDays(HOJE.getDayOfWeek().getValue() - 1L);
  private static final long PRESENCA = 1;
  private static final long THEMATIC = 3;

  @Autowired private Pontuacao pontuacao;
  private Cliente s;
  private long livre;
  private long dela;

  @BeforeEach
  void preparar() {
    s = como(Cargo.SECRETARIA);
    dela = turma("Dela", outra, "10:00", "11:00");
    livre = forma("Música", 7);
  }

  private long forma(String nome, int pontos) {
    Resposta r = s.pedir("POST", ROTA + "/criterios", Map.of("nome", nome, "pontos", pontos));
    assertThat(r.status()).as(r.corpo().toString()).isEqualTo(200);
    return dono.sql("SELECT max(id) FROM criterio_champions").query(Long.class).single();
  }

  private static Map<String, Object> item(long forma, int quantidade, Long... alunos) {
    return Map.of("criterioId", forma, "quantidade", quantidade, "alunoIds", List.of(alunos));
  }

  private static Resposta por(Cliente q, long turma, LocalDate dia, List<?> itens) {
    return q.pedir("PUT", ROTA + "/semanas/" + dia + "/turmas/" + turma, Map.of("itens", itens));
  }

  private static String lancou(Cliente q, long turma, LocalDate dia, Map<String, Object> item) {
    return codigo(por(q, turma, dia, List.of(item)));
  }

  private JsonNode semana(Cliente q, LocalDate dia, long turma) {
    for (JsonNode t : q.get(ROTA + "/semanas/" + dia).corpo().path("turmas"))
      if (t.path("id").asLong() == turma) return t;
    throw new AssertionError("turma fora da lista");
  }

  private static JsonNode historico(Cliente q) {
    return q.get(ROTA + "/historico/geral").corpo();
  }

  private Pontuacao.TurmaNoPlacar noGeral(long turma) {
    return pontuacao.placares().get("geral").turmas().stream()
        .filter(t -> t.id() == turma)
        .findFirst()
        .orElseThrow();
  }

  private long thematic(LocalDate dia, String... provas) {
    Resposta r =
        d.pedir(
            "POST",
            "/api/thematic",
            Map.of(
                "tema",
                "Heroes",
                "provas",
                List.of(provas),
                "itens",
                List.of(Map.of("turmaId", turma, "data", dia.toString()))));
    assertThat(r.status()).as(r.corpo().toString()).isEqualTo(200);
    return dono.sql("SELECT max(id) FROM thematic").query(Long.class).single();
  }

  private JsonNode notaDaThematic(long id, long aluno, List<Integer> antes, List<Integer> depois) {
    Map<String, Object> n = new HashMap<>();
    n.put("alunoId", aluno);
    n.put("anterior", antes);
    n.put("valores", depois);
    Resposta r = d.pedir("PUT", "/api/thematic/" + id + "/notas", List.of(n));
    assertThat(r.status()).as(r.corpo().toString()).isEqualTo(200);
    return r.corpo();
  }

  private long encontro(LocalDate dia, long professor) {
    s.pedir(
        "POST",
        "/api/clube",
        Map.of(
            "data", dia.toString(),
            "inicio", "18:00",
            "fim", "19:00",
            "tema", "Viagens",
            "idioma", "Inglês",
            "professorId", professor));
    return dono.sql("SELECT max(id) FROM encontro").query(Long.class).single();
  }

  private void foi(long encontro, long aluno, boolean venceu) {
    Resposta r =
        s.pedir("PUT", "/api/clube/" + encontro + "/presencas/" + aluno, Map.of("venceu", venceu));
    assertThat(r.status()).as(r.corpo().toString()).isEqualTo(200);
  }

  private void naMao(long forma, int quantidade, LocalDate semana, Long aluno) {
    long id =
        dono.sql(
                """
                INSERT INTO ponto_champions (turma_id, semana, criterio_id, quantidade, pontos, por, em)
                VALUES (?, ?, ?, ?, 5, 'Lia', now()) RETURNING id
                """)
            .params(turma, semana, forma, quantidade)
            .query(Long.class)
            .single();
    if (aluno != null)
      dono.sql("INSERT INTO aluno_no_champions VALUES (?, ?)").params(id, aluno).update();
  }

  @Test
  void lancarDeNovoCorrigeEmVezDeSomar() {
    // Qualquer dia cai na segunda-feira da semana dele.
    assertThat(lancou(p, turma, HOJE, item(livre, 0, ana, beto))).isEqualTo("aceitou");
    assertThat(noGeral(turma).pontos()).isEqualTo(14);
    assertThat(noGeral(turma).semana()).isEqualTo(14);
    assertThat(noGeral(turma).posicao()).isEqualTo(1);
    var t = por(p, turma, SEMANA, List.of(item(livre, 9, ana))).corpo();
    assertThat(t.path("semana").asString()).isEqualTo(SEMANA.toString());
    var i = semana(p, HOJE, turma).path("itens").get(0);
    // Com nomes, a quantidade é o número deles.
    assertThat(i.path("quantidade").asInt()).isEqualTo(1);
    assertThat(i.path("alunoIds").toString()).isEqualTo("[" + ana + "]");
    assertThat(i.path("pontos").asInt()).isEqualTo(7);
    assertThat(noGeral(turma).pontos()).isEqualTo(7);
    lancou(p, turma, HOJE, item(livre, 0));
    assertThat(noGeral(turma).pontos()).isZero();
    assertThat(contar("ponto_champions")).isZero();
    // Cada aluno que ganhou ou perdeu o ponto fica na auditoria dele.
    assertThat(
            dono.sql(
                    """
                    SELECT acao FROM auditoria
                    WHERE registro_tipo = 'ponto_do_aluno' AND pessoa_id = ? ORDER BY id
                    """)
                .param(ana)
                .query(String.class)
                .list())
        .containsExactly("CRIOU", "EXCLUIU");
  }

  @Test
  void empateDivideAPosicao() {
    long tres = turma("Zebra", outra, "12:00", "13:00");
    lancou(d, turma, HOJE, item(livre, 2));
    lancou(d, dela, HOJE.minusDays(7), item(livre, 2));
    lancou(d, tres, HOJE, item(livre, 1));
    var placar = pontuacao.placares().get("geral");
    assertThat(placar.turmas()).extracting("posicao").containsExactly(1, 1, 3);
    assertThat(placar.ate()).isEqualTo(SEMANA);
    // Só a última semana lançada.
    assertThat(noGeral(dela).semana()).isZero();
    assertThat(noGeral(dela).professor()).isEqualTo("Teacher outra");
    assertThat(placar.pessoas()).isEmpty();
  }

  @Test
  void cadaTrimestreContaSeparado() {
    int ano = HOJE.getYear();
    naMao(livre, 1, segunda(LocalDate.of(ano, 2, 4)), null);
    naMao(livre, 2, segunda(LocalDate.of(ano, 5, 6)), null);
    naMao(livre, 4, segunda(LocalDate.of(ano - 1, 5, 6)), null);
    var p = pontuacao.placares();
    assertThat(p.keySet()).containsExactly("1", "2", "3", "4", "geral");
    assertThat(p.values().stream().map(x -> x.turmas().getFirst().pontos()))
        .containsExactly(5, 10, 0, 0, 35);
    assertThat(p.get("3").ate()).isNull();
    assertThat(d.get(ROTA + "/historico/2").corpo().path("itens")).hasSize(1);
    assertThat(d.get(ROTA + "/historico/5").status()).isEqualTo(404);
  }

  private static LocalDate segunda(LocalDate dia) {
    return dia.minusDays(dia.getDayOfWeek().getValue() - 1L);
  }

  @Test
  void mudarOuRemoverAFormaNaoMexeNoQueJaFoiLancado() {
    lancou(s, turma, HOJE, item(livre, 1));
    s.pedir("PUT", ROTA + "/criterios/" + livre, Map.of("nome", " Canto ", "pontos", 50));
    lancou(s, turma, HOJE, item(livre, 2));
    assertThat(noGeral(turma).pontos()).isEqualTo(14);
    lancou(s, turma, HOJE.minusDays(7), item(livre, 1));
    assertThat(noGeral(turma).pontos()).isEqualTo(64);
    assertThat(historico(p).path("itens").get(0).path("criterio").asString()).isEqualTo("Canto");
    var r = s.pedir("DELETE", ROTA + "/criterios/" + livre, null);
    assertThat(r.corpo()).hasSize(3);
    assertThat(noGeral(turma).pontos()).isEqualTo(64);
    var i = historico(p).path("itens").get(0);
    assertThat(i.path("criterio").asString()).isEmpty();
    assertThat(i.path("tipo").isNull()).isTrue();
    assertThat(lancou(s, turma, HOJE, item(livre, 1))).isEqualTo("dados_invalidos");
    assertThat(codigo(s.pedir("DELETE", ROTA + "/criterios/" + livre, null)))
        .isEqualTo("nao_encontrado");
    assertThat(forma("Outra", 1)).isGreaterThan(livre);
  }

  @Test
  void asFormasTemLimiteEAsAutomaticasNaoSaem() {
    for (var x :
        List.of(
            Map.entry(" ", 5),
            Map.entry("n".repeat(61), 5),
            Map.entry("a", 0),
            Map.entry("a", 1001)))
      assertThat(
              codigo(
                  s.pedir(
                      "POST",
                      ROTA + "/criterios",
                      Map.of("nome", x.getKey(), "pontos", x.getValue()))))
          .isEqualTo("dados_invalidos");
    assertThat(codigo(s.pedir("DELETE", ROTA + "/criterios/1", null))).isEqualTo("pontos_do_clube");
    assertThat(codigo(s.pedir("DELETE", ROTA + "/criterios/3", null)))
        .isEqualTo("pontos_da_thematic");
    assertThat(codigo(c.pedir("DELETE", ROTA + "/criterios/" + livre, null)))
        .isEqualTo("sem_permissao");
  }

  @Test
  void oProfessorLancaSoNasTurmasDele() {
    assertThat(lancou(p, dela, HOJE, item(livre, 1))).isEqualTo("nao_encontrado");
    assertThat(p.get(ROTA + "/semanas/" + HOJE).corpo().path("turmas")).hasSize(1);
    assertThat(c.get(ROTA + "/semanas/" + HOJE).corpo().path("turmas")).hasSize(2);
    long estranho = aluno("Zeca", dela);
    assertThat(lancou(p, turma, HOJE, item(livre, 0, estranho))).isEqualTo("dados_invalidos");
    assertThat(lancou(p, turma, HOJE, item(livre, -1))).isEqualTo("dados_invalidos");
    assertThat(lancou(p, turma, HOJE, item(livre, 1000))).isEqualTo("dados_invalidos");
    assertThat(lancou(p, turma, HOJE.plusDays(1), item(livre, 1))).isEqualTo("dados_invalidos");
    assertThat(codigo(por(p, turma, HOJE, List.of(item(livre, 1), item(livre, 2)))))
        .isEqualTo("dados_invalidos");
    assertThat(contar("ponto_champions")).isZero();
    assertThat(como(Cargo.PAINEL).get(ROTA + "/historico/geral").status()).isEqualTo(403);
  }

  @Test
  void quemSaiuDaTurmaContinuaMarcadoNaquelaSemana() {
    lancou(p, turma, HOJE, item(livre, 0, ana));
    dono.sql("UPDATE vinculo SET fim = ?, saida = 'RETIRADA' WHERE aluno_id = ?")
        .params(HOJE, ana)
        .update();
    assertThat(semana(p, HOJE, turma).path("alunos")).hasSize(2);
    assertThat(semana(p, HOJE.minusDays(7), turma).path("alunos")).hasSize(1);
    assertThat(lancou(p, turma, HOJE, item(livre, 0, ana, beto))).isEqualTo("aceitou");
    assertThat(lancou(p, turma, HOJE.minusDays(7), item(livre, 0, ana)))
        .isEqualTo("dados_invalidos");
  }

  @Test
  void aConversationClubPontuaSozinha() {
    long e = encontro(HOJE, daniel);
    foi(e, ana, true);
    foi(e, beto, false);
    var a = semana(d, HOJE, turma).path("automaticos");
    assertThat(a.get(0).path("pontos").asInt()).isEqualTo(20);
    assertThat(a.get(1).path("pontos").asInt()).isEqualTo(5);
    assertThat(noGeral(turma).pontos()).isEqualTo(25);
    var pessoas = pontuacao.placares().get("geral").pessoas();
    assertThat(pessoas).extracting("pontos").containsExactly(15, 10);
    // Mudar o valor não muda o encontro que já tem presença; tirar a presença tira os pontos.
    s.pedir("PUT", ROTA + "/criterios/1", Map.of("nome", "Presença", "pontos", 90));
    assertThat(noGeral(turma).pontos()).isEqualTo(25);
    s.pedir("DELETE", "/api/clube/" + e + "/presencas/" + ana, null);
    assertThat(noGeral(turma).pontos()).isEqualTo(10);
    assertThat(lancou(d, turma, HOJE, item(PRESENCA, 0, ana))).isEqualTo("pontos_do_clube");
    // Turma sem aluno cadastrado só tem a quantidade.
    assertThat(lancou(d, dela, HOJE, item(PRESENCA, 3))).isEqualTo("aceitou");
    // Cada um só abre o encontro que alcança.
    assertThat(origem(historico(p), "CLUBE").path("rota").asString())
        .isEqualTo("/conversation-club/" + e);
    var h = origem(historico(como("outra")), "CLUBE");
    assertThat(h.path("rota").isNull()).isTrue();
    assertThat(h.path("tema").asString()).isEqualTo("Viagens");
  }

  private static JsonNode origem(JsonNode historico, String qual) {
    for (JsonNode i : historico.path("itens"))
      if (i.path("origem").asString().equals(qual)) return i;
    throw new AssertionError("sem " + qual);
  }

  private int daThematic(LocalDate dia) {
    for (JsonNode a : semana(d, dia, turma).path("automaticos"))
      if (a.path("criterioId").asLong() == THEMATIC) return a.path("pontos").asInt();
    throw new AssertionError("não pontua sozinha");
  }

  @Test
  void aNotaDaThematicValeUmaVezPorAlunoNaSemanaDela() {
    long id = thematic(HOJE, "7-8", "9-10");
    assertThat(daThematic(HOJE)).isZero();
    notaDaThematic(id, ana, null, List.of(5, 5, 5, 5));
    var f = notaDaThematic(id, beto, null, List.of(0, 0, 0, 0));
    assertThat(f.path("champions").path("total").asInt()).isEqualTo(5);
    assertThat(daThematic(HOJE)).isEqualTo(5);
    s.pedir("PUT", ROTA + "/criterios/3", Map.of("nome", "Apresentação", "pontos", 50));
    notaDaThematic(id, beto, List.of(0, 0, 0, 0), List.of(1, 0, 0, 0));
    assertThat(daThematic(HOJE)).isEqualTo(10);
    LocalDate antes = HOJE.minusDays(7);
    d.pedir(
        "PUT",
        "/api/thematic/" + id,
        Map.of("data", antes.toString(), "tema", "Heroes", "provas", List.of("7-8", "9-10")));
    assertThat(daThematic(HOJE)).isZero();
    assertThat(daThematic(antes)).isEqualTo(10);
    notaDaThematic(id, ana, List.of(5, 5, 5, 5), null);
    assertThat(daThematic(antes)).isEqualTo(5);
    assertThat(lancou(d, turma, HOJE, item(THEMATIC, 0, ana))).isEqualTo("pontos_da_thematic");
  }

  @Test
  void oQueJaEstavaNaMaoNaoSomaDeNovo() {
    long id = thematic(HOJE, "7-8");
    notaDaThematic(id, ana, null, List.of(3, 3, 3, 3));
    notaDaThematic(id, beto, null, List.of(3, 3, 3, 3));
    naMao(THEMATIC, 1, SEMANA, ana);
    assertThat(daThematic(HOJE)).isEqualTo(5);
    assertThat(d.get("/api/thematic/" + id).corpo().path("champions").path("total").asInt())
        .isEqualTo(5);
    assertThat(noGeral(turma).pontos()).isEqualTo(10);
    dono.sql("DELETE FROM aluno_no_champions").update();
    assertThat(daThematic(HOJE)).isEqualTo(5);
    // O que já está pode diminuir, nunca aumentar.
    assertThat(lancou(d, turma, HOJE, item(THEMATIC, 2))).isEqualTo("pontos_da_thematic");
    assertThat(lancou(d, turma, HOJE, item(THEMATIC, 0))).isEqualTo("aceitou");
    assertThat(daThematic(HOJE)).isEqualTo(10);
  }

  @Test
  void semNotaDeThematicNoLivroOPontoELancadoAMao() {
    long pippa =
        dono.sql("SELECT id FROM livro WHERE nome = 'Pippa and Pop I'").query(Long.class).single();
    livro(pippa, 1);
    assertThat(semana(d, HOJE, turma).path("automaticos")).hasSize(2);
    assertThat(lancou(d, turma, HOJE, item(THEMATIC, 0, ana))).isEqualTo("aceitou");
    assertThat(noGeral(turma).pontos()).isEqualTo(5);
  }

  @Test
  void oHistoricoDeTodasAsTurmasSomaOMesmoQueAClassificacao() {
    long id = thematic(HOJE, "7-8");
    notaDaThematic(id, ana, null, List.of(3, 3, 3, 3));
    foi(encontro(HOJE, outra), beto, true);
    lancou(d, dela, HOJE.minusDays(7), item(livre, 3));
    var h = historico(p);
    assertThat(h.path("itens")).hasSize(4);
    assertThat(h.path("itens").get(3).path("por").asString()).isEqualTo("direcao");
    assertThat(h.path("itens").get(3).path("total").asInt()).isEqualTo(21);
    for (JsonNode t : h.path("turmas"))
      assertThat(t.path("pontos").asInt()).isEqualTo(noGeral(t.path("id").asLong()).pontos());
    var x = origem(h, "THEMATIC");
    assertThat(x.path("rota").asString()).isEqualTo("/thematic-class/" + id);
    assertThat(x.path("alunos").toString()).isEqualTo("[\"Ana\"]");
    // Outro professor vê os pontos, mas não abre a Thematic Class.
    h = historico(como("outra"));
    assertThat(h.path("turmas")).hasSize(2);
    assertThat(origem(h, "THEMATIC").path("rota").isNull()).isTrue();
  }

  @Test
  void quemFoiAnonimizadoSomeDaListaMasOsPontosFicam() {
    lancou(d, turma, HOJE, item(livre, 0, ana));
    var r = d.pedir("POST", "/api/lgpd/exportacao", Map.of("tipo", "alunos", "id", ana));
    JsonNode secao = null;
    for (JsonNode x : r.corpo()) if (x.path("id").asString().equals("champions")) secao = x;
    assertThat(secao).as(r.corpo().toString()).isNotNull();
    assertThat(secao.toString()).contains(SEMANA.toString(), "Música", "7");
    dono.sql("UPDATE aluno SET nome = 'Anonimizado', anonimizado = true WHERE id = ?")
        .param(ana)
        .update();
    assertThat(pontuacao.placares().get("geral").pessoas()).isEmpty();
    assertThat(noGeral(turma).pontos()).isEqualTo(7);
  }
}
