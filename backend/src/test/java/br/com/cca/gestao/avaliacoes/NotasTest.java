package br.com.cca.gestao.avaliacoes;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.apoio.Cliente.Resposta;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

class NotasTest extends ComNotas {
  private static Map<String, Object> avaliacao(
      String criterio, String nome, LocalDate data, String maximo, String peso) {
    Map<String, Object> a = new HashMap<>();
    a.put("criterio", criterio);
    a.put("nome", nome);
    a.put("descricao", "");
    a.put("data", data == null ? null : data.toString());
    a.put("maximo", new BigDecimal(maximo));
    a.put("peso", new BigDecimal(peso));
    return a;
  }

  private Resposta recuperar(Cliente quem, long avaliacao, long aluno, String valor, LocalDate em) {
    return quem.pedir(
        "POST",
        prova(turma, 1) + "/recuperacoes",
        Map.of(
            "avaliacaoId",
            avaliacao,
            "alunoId",
            aluno,
            "valor",
            new BigDecimal(valor),
            "data",
            em.toString()));
  }

  private static List<String> textos(JsonNode l, String campo) {
    List<String> r = new ArrayList<>();
    for (JsonNode x : l) r.add(x.path(campo).isNull() ? "-" : x.path(campo).asString());
    return r;
  }

  /** Os critérios que a escola passou, por livro: número de provas, pontos na ordem e o mínimo. */
  private static final List<String> LIVROS =
      List.of(
          "1;8;25 25 20 15 15;16",
          "2;8;25 25 20 15 15;16",
          "3;8;25 25 20 15 15;16",
          "4;8;25 25 20 15 15;16",
          "5;12;50 25 10 10 5;20",
          "6;12;50 25 10 10 5;20",
          "7;8;20 30 30 20;8",
          "10;8;20 30 30 20;8",
          "11;8;20 30 30 20;8",
          "8;8;60 10 20 10;24",
          "12;8;60 10 20 10;24",
          "13;8;60 10 20 10;24",
          "18;9;20 40 30 10;-",
          "19;9;20 40 30 10;-",
          "20;9;20 40 30 10;-");

  /** Prova, Thematic, libro e participação de cada unidade, da tabela do espanhol. */
  private static final List<String> ESPANHOL =
      List.of(
          "9;58 20 12 10|67 20 7 6|55 20 13 12|40 20 21 19|54 20 14 12|47 20 17 16",
          "14;62 20 10 8|55 20 13 12|53 20 14 13|55 20 13 12|55 20 13 12|51 20 15 14",
          "15;49 20 16 15|71 20 5 4|52 20 15 13|44 20 19 17|41 20 20 19|51 20 15 14",
          "16;43 20 19 18|43 20 19 18|49 20 16 15|43 20 19 18|44 20 19 17|65 20 8 7",
          "17;45 20 18 17|46 20 18 16|51 20 15 14|56 20 13 11|55 20 13 12|50 20 16 14");

  @Test
  void lancamentoDizSeOGabaritoDaProvaJaChegou() {
    String notas = "/api/turmas/" + turma + "/notas/";
    JsonNode antes = p.get(notas + 1).corpo();
    assertThat(antes.path("livroId").asLong()).isEqualTo(4);
    assertThat(antes.path("temGabarito").toString()).isEqualTo("false");
    byte[] pdf = "%PDF-1.7 respostas".getBytes();
    assertThat(d.enviar("PUT", "/api/livros/4/gabaritos/1-2", "arquivo", "r.pdf", pdf).status())
        .isEqualTo(200);
    assertThat(p.get(notas + 1).corpo().path("temGabarito").toString()).isEqualTo("true");
    assertThat(p.get(notas + 2).corpo().path("temGabarito").toString()).isEqualTo("false");
  }

  @Test
  void cadaLivroTemOsPontosDaEscola() {
    for (String linha : LIVROS) {
      String[] l = linha.split(";");
      livro(Long.parseLong(l[0]), 1);
      int provas = Integer.parseInt(l[1]);
      var t = p.get(prova(turma, 1)).corpo();
      assertThat(t.path("provas")).as(linha).hasSize(provas);
      assertThat(t.path("mediaMinima").asInt()).isEqualTo(60);
      assertThat(String.join(" ", textos(t.path("criterios"), "pontos"))).isEqualTo(l[2]);
      List<String> minimos = textos(t.path("criterios"), "minimo");
      assertThat(minimos.getFirst()).as(linha).isEqualTo(l[3]);
      assertThat(minimos.subList(1, minimos.size())).containsOnly("-");
      assertThat(p.get(prova(turma, provas)).status()).isEqualTo(200);
      assertThat(p.get(prova(turma, provas + 1)).status()).isEqualTo(404);
      assertThat(p.get(prova(turma, 0)).status()).isEqualTo(404);
    }
  }

  @Test
  void noEspanholCadaUnidadeTemOsProprios() {
    for (String linha : ESPANHOL) {
      livro(Long.parseLong(linha.split(";")[0]), 2);
      String[] unidades = linha.split(";")[1].split("\\|");
      for (int n = 1; n <= unidades.length; n++) {
        var t = p.get(prova(turma, n)).corpo();
        assertThat(t.path("provas")).hasSize(6);
        assertThat(String.join(" ", textos(t.path("criterios"), "pontos")))
            .as(linha)
            .isEqualTo(unidades[n - 1]);
        // O mínimo da prova escrita é 40% dela.
        BigDecimal escrita = new BigDecimal(unidades[n - 1].split(" ")[0]);
        assertThat(t.path("criterios").get(0).path("minimo").decimalValue())
            .isEqualByComparingTo(escrita.multiply(new BigDecimal("0.4")));
      }
      var b = p.get("/api/turmas/" + turma + "/boletins/" + ana).corpo();
      assertThat(b.path("criterios").get(0).path("pontos").isNull()).isTrue();
      assertThat(b.path("criterios").get(0).path("notas").get(1).path("ate").asString())
          .isEqualTo(unidades[1].split(" ")[0]);
    }
  }

  @Test
  void lancarCriaAAvaliacaoPadraoUmaVezSo() {
    var t = lancar(p, turma, 1, ana, "20", "20").corpo();
    var a = linha(t, ana);
    assertThat(a.path("total").asInt()).isEqualTo(40);
    assertThat(a.path("situacao").asString()).isEqualTo("PARCIAL");
    assertThat(linha(t, beto).path("situacao").asString()).isEqualTo("SEM_NOTAS");
    t = lancar(p, turma, 1, beto, "25", "25", "20", "15", "15").corpo();
    assertThat(linha(t, beto).path("total").asInt()).isEqualTo(100);
    assertThat(linha(t, beto).path("situacao").asString()).isEqualTo("ATINGIU");
    assertThat(contar("avaliacao_turma")).isEqualTo(5);
    assertThat(t.path("avaliacoes").get(0).path("professor").asString()).isEqualTo("professor");
    assertThat(p.get(prova(turma, 1)).corpo()).isEqualTo(t);
    assertThat(
            contar(
                "auditoria WHERE registro_tipo = 'nota' AND acao = 'CRIOU' AND pessoa_id = ?", ana))
        .isEqualTo(2);
  }

  @Test
  void recusaNotaErradaSemGravarNada() {
    for (String valor : List.of("25.01", "-1", "10.555")) {
      var l =
          List.of(
              nota(null, "Prova oral", ana, null, "10"),
              nota(null, "Prova escrita", ana, null, valor));
      assertThat(codigo(p.pedir("PUT", prova(turma, 1), l))).isEqualTo("dados_invalidos");
    }
    var repetida = nota(null, "Prova oral", ana, null, "10");
    assertThat(codigo(p.pedir("PUT", prova(turma, 1), List.of(repetida, repetida))))
        .isEqualTo("dados_invalidos");
    var fora = nota(null, "Prova oral", 999, null, "10");
    assertThat(codigo(p.pedir("PUT", prova(turma, 1), List.of(fora)))).isEqualTo("conflito");
    var outro = nota(null, "Inventado", ana, null, "10");
    assertThat(codigo(p.pedir("PUT", prova(turma, 1), List.of(outro)))).isEqualTo("conflito");
    var semCriterio = nota(null, null, ana, null, "10");
    assertThat(codigo(p.pedir("PUT", prova(turma, 1), List.of(semCriterio))))
        .isEqualTo("dados_invalidos");
    assertThat(contar("nota")).isZero();
    assertThat(contar("avaliacao_turma")).isZero();
  }

  @Test
  void quemChegaDepoisNaoSobrescreve() throws Exception {
    lancar(p, turma, 1, ana, "20");
    long id = p.get(prova(turma, 1)).corpo().path("avaliacoes").get(0).path("id").asLong();
    var velha = List.of(nota(id, "Prova escrita", ana, null, "10"));
    assertThat(codigo(p.pedir("PUT", prova(turma, 1), velha))).isEqualTo("conflito");
    // Três pessoas na mesma célula ao mesmo tempo: uma grava e as outras são avisadas.
    List<Callable<Integer>> juntos = new ArrayList<>();
    for (int i = 0; i < 3; i++) {
      Cliente x = como(Cargo.PROFESSOR);
      var l = List.of(nota(id, "Prova escrita", ana, "20", "1" + i));
      juntos.add(() -> x.pedir("PUT", prova(turma, 1), l).status());
    }
    List<Integer> r = new ArrayList<>();
    try (var e = Executors.newFixedThreadPool(3)) {
      for (var f : e.invokeAll(juntos)) r.add(f.get());
    }
    assertThat(r).containsExactlyInAnyOrder(200, 409, 409);
  }

  @Test
  void mudarOuApagarFicaNoBoletimDeQuemAcompanha() {
    lancar(p, turma, 1, ana, "20");
    lancar(p, turma, 1, ana, "18.5");
    long id = p.get(prova(turma, 1)).corpo().path("avaliacoes").get(0).path("id").asLong();
    var igual = nota(id, "Prova escrita", ana, "18.50", "18.5");
    assertThat(p.pedir("PUT", prova(turma, 1), List.of(igual)).status()).isEqualTo(200);
    var apagar = nota(id, "Prova escrita", ana, "18.5", null);
    assertThat(p.pedir("PUT", prova(turma, 1), List.of(apagar)).status()).isEqualTo(200);
    String boletim = "/api/turmas/" + turma + "/boletins/" + ana;
    var l = c.get(boletim).corpo().path("alteracoes");
    assertThat(l).hasSize(2);
    assertThat(l.get(0).path("de").asString()).isEqualTo("18.5");
    assertThat(l.get(0).path("para").isNull()).isTrue();
    assertThat(l.get(1).path("prova").asString()).isEqualTo("1-2");
    assertThat(p.get(boletim).corpo().path("alteracoes").isNull()).isTrue();
  }

  @Test
  void aRecuperacaoERepetidaAtePassarEValeAMaior() {
    var t = lancar(p, turma, 1, ana, "15.99", "25", "20", "15", "15").corpo();
    var a = linha(t, ana);
    assertThat(a.path("situacao").asString()).isEqualTo("RECUPERACAO");
    assertThat(a.path("abaixo").get(0).asString()).isEqualTo("Prova escrita");
    assertThat(a.path("recuperaveis")).hasSize(1);
    long escrita = a.path("recuperaveis").get(0).path("avaliacaoId").asLong();
    long oral = t.path("avaliacoes").get(1).path("id").asLong();
    assertThat(codigo(recuperar(p, oral, ana, "25", HOJE))).isEqualTo("sem_recuperacao");
    assertThat(codigo(recuperar(p, escrita, ana, "25.5", HOJE))).isEqualTo("dados_invalidos");
    assertThat(codigo(recuperar(p, escrita, ana, "20", HOJE.plusDays(1))))
        .isEqualTo("dados_invalidos");
    // Uma nota menor não piora a que já existe.
    a = linha(recuperar(p, escrita, ana, "10", HOJE).corpo(), ana);
    assertThat(a.path("celulas").get(0).path("melhor").asString()).isEqualTo("15.99");
    assertThat(a.path("situacao").asString()).isEqualTo("RECUPERACAO");
    a = linha(recuperar(p, escrita, ana, "16", HOJE).corpo(), ana);
    assertThat(a.path("situacao").asString()).isEqualTo("ATINGIU");
    assertThat(a.path("total").asInt()).isEqualTo(91);
    assertThat(a.path("celulas").get(0).path("recuperacoes")).hasSize(2);
    assertThat(codigo(recuperar(p, escrita, ana, "25", HOJE))).isEqualTo("sem_recuperacao");
    var apagar = nota(escrita, "Prova escrita", ana, "15.99", null);
    assertThat(codigo(p.pedir("PUT", prova(turma, 1), List.of(apagar))))
        .isEqualTo("nota_com_recuperacao");
    var b = p.get("/api/turmas/" + turma + "/boletins/" + ana).corpo();
    assertThat(b.path("criterios").get(0).path("notas").get(0).path("recuperacao").asBoolean())
        .isTrue();
    // Desfazer tira só a última; a original não sai por aqui.
    String rota = prova(turma, 1) + "/recuperacoes/" + escrita + "/" + ana;
    assertThat(linha(p.pedir("DELETE", rota, null).corpo(), ana).path("situacao").asString())
        .isEqualTo("RECUPERACAO");
    assertThat(p.pedir("DELETE", rota, null).status()).isEqualTo(200);
    assertThat(p.pedir("DELETE", rota, null).status()).isEqualTo(404);
  }

  @Test
  void totalAbaixoDaMediaLiberaQualquerCriterio() {
    var a = linha(lancar(p, turma, 1, ana, "16", "13.99", "10", "10", "10").corpo(), ana);
    assertThat(a.path("total").asString()).isEqualTo("59.99");
    assertThat(a.path("situacao").asString()).isEqualTo("RECUPERACAO");
    assertThat(a.path("abaixo")).isEmpty();
    assertThat(a.path("recuperaveis")).hasSize(5);
    var b = linha(lancar(p, turma, 1, beto, "16", "14", "10", "10", "10").corpo(), beto);
    assertThat(b.path("total").asInt()).isEqualTo(60);
    assertThat(b.path("situacao").asString()).isEqualTo("ATINGIU");
  }

  @Test
  void duasAvaliacoesDividemOsPontosDoCriterio() {
    String rota = prova(turma, 1) + "/avaliacoes";
    var nova = avaliacao("Prova oral", " Seminário ", null, "10", "3");
    var t = p.pedir("POST", rota, nova).corpo();
    // A que já valia sozinha continua ao lado da nova.
    assertThat(textos(t.path("avaliacoes"), "nome"))
        .containsExactly(
            "Prova escrita",
            "Prova oral",
            "Seminário",
            "Thematic Class",
            "Workbook",
            "Participação");
    t = lancar(p, turma, 1, ana, null, "25", "5").corpo();
    // (25/25 × 1 + 5/10 × 3) ÷ 4 × 25
    assertThat(linha(t, ana).path("total").asString()).isEqualTo("15.63");
    long id = t.path("avaliacoes").get(2).path("id").asLong();
    String dela = rota + "/" + id;
    assertThat(codigo(p.pedir("DELETE", dela, null))).isEqualTo("avaliacao_com_notas");
    assertThat(codigo(p.pedir("PUT", dela, avaliacao("Workbook", "Seminário", null, "10", "3"))))
        .isEqualTo("avaliacao_com_notas");
    assertThat(codigo(p.pedir("PUT", dela, avaliacao("Prova oral", "Seminário", null, "4", "3"))))
        .isEqualTo("maximo_menor_que_nota");
    t = p.pedir("PUT", dela, avaliacao("Prova oral", "Seminário", HOJE, "5", "1")).corpo();
    assertThat(linha(t, ana).path("total").asInt()).isEqualTo(25);
    var padrao = avaliacao("Prova oral", "x", null, "10", "1");
    padrao.put("padrao", true);
    assertThat(codigo(p.pedir("POST", rota, padrao))).isEqualTo("conflito");
    for (var errada :
        List.of(
            avaliacao("Outro", "x", null, "10", "1"),
            avaliacao("Prova oral", "  ", null, "10", "1"),
            avaliacao("Prova oral", "x", null, "0", "1"),
            avaliacao("Prova oral", "x", null, "1000.5", "1"),
            avaliacao("Prova oral", "x", null, "10", "0"),
            avaliacao("Prova oral", "x", LocalDate.of(1999, 1, 1), "10", "1")))
      assertThat(codigo(p.pedir("POST", rota, errada))).isEqualTo("dados_invalidos");
    // Avaliação de outra prova não é alcançada por esta.
    assertThat(p.pedir("DELETE", prova(turma, 2) + "/avaliacoes/" + id, null).status())
        .isEqualTo(404);
  }

  @Test
  void avaliacaoDoFuturoNaoRecebeNota() {
    var a = avaliacao("Prova oral", "Oral", HOJE.plusDays(1), "25", "1");
    a.put("padrao", true);
    assertThat(p.pedir("POST", prova(turma, 1) + "/avaliacoes", a).status()).isEqualTo(200);
    assertThat(codigo(lancar(p, turma, 1, ana, null, "20"))).isEqualTo("avaliacao_futura");
    // Marcada para amanhã, ainda não começou a prova: nada é cobrado.
    assertThat(painel(p).path("faltando").asInt()).isZero();
  }

  private JsonNode painel(Cliente quem) {
    return quem.get("/api/notas").corpo().path("turmas").get(0);
  }

  @Test
  void oPainelSoCobraDasProvasComecadas() {
    assertThat(painel(p).path("faltando").asInt()).isZero();
    lancar(p, turma, 1, ana, "10", "25", "20", "15", "15");
    lancar(p, turma, 1, beto, "20");
    var t = painel(p);
    assertThat(t.path("faltando").asInt()).isEqualTo(4);
    assertThat(t.path("emRecuperacao").asInt()).isEqualTo(1);
    assertThat(t.path("media").asInt()).isEqualTo(85);
    var r = c.get("/api/notas").corpo().path("recuperacao");
    assertThat(r).hasSize(1);
    assertThat(r.get(0).path("nome").asString()).isEqualTo("Ana");
    assertThat(como("outra").get("/api/notas").corpo().path("turmas")).isEmpty();
  }

  /** Uma aula por dia, a partir de ontem, com a tarefa conferida de cada aluno. */
  private void tarefa(int dia, int unidade, long aluno, String situacao) {
    dono.sql(
            """
            INSERT INTO aula (turma_id, data, ciclo, por, em, conteudo, atividades,
              observacao, tarefa, tarefa_unidade)
            VALUES (?, ?, 1, 'x', now(), '', '', '', 'Ler', ?) ON CONFLICT DO NOTHING
            """)
        .params(turma, HOJE.minusDays(dia), unidade)
        .update();
    dono.sql(
            """
            INSERT INTO entrega (aula_id, aluno_id, situacao)
            SELECT id, ?, ? FROM aula WHERE turma_id = ? AND data = ?
            """)
        .params(aluno, situacao, turma, HOJE.minusDays(dia))
        .update();
  }

  @Test
  void oWorkbookVemDasTarefasAteOProfessorDigitar() {
    tarefa(1, 1, ana, "FEZ");
    tarefa(2, 2, ana, "PARTE");
    tarefa(3, 3, ana, "NAO_FEZ"); // unidade da prova seguinte
    var t = p.get(prova(turma, 1)).corpo();
    assertThat(linha(t, ana).path("celulas").get(3).path("calculada").asString())
        .isEqualTo("11.25");
    assertThat(linha(t, ana).path("total").asString()).isEqualTo("11.25");
    assertThat(linha(t, ana).path("celulas").get(3).path("valor").isNull()).isTrue();
    // Sem tarefa conferida não vira zero.
    assertThat(linha(t, beto).path("situacao").asString()).isEqualTo("SEM_NOTAS");
    t = lancar(p, turma, 1, ana, null, null, null, "15").corpo();
    assertThat(linha(t, ana).path("total").asInt()).isEqualTo(15);
    var b = c.get("/api/turmas/" + turma + "/boletins/" + ana).corpo().path("alteracoes");
    assertThat(b.get(0).path("de").asString()).isEqualTo("11.25");
  }

  @Test
  void naTransferenciaAsNotasVaoComOAluno() {
    lancar(p, turma, 1, ana, "20", "20", "18", "12", "10");
    long dois = turma("Dois", outra, "07:00", "08:00");
    var r =
        como(Cargo.SECRETARIA)
            .pedir(
                "POST",
                "/api/turmas/" + turma + "/transferencias",
                Map.of("alunoId", ana, "destinoId", dois));
    assertThat(r.status()).isEqualTo(200);
    Cliente o = como("outra");
    var a = linha(o.get(prova(dois, 1)).corpo(), ana);
    assertThat(a.path("total").asInt()).isEqualTo(80);
    assertThat(a.path("celulas").get(0).path("recebido").asInt()).isEqualTo(20);
    assertThat(a.path("celulas").get(0).path("valor").isNull()).isTrue();
    // A nota da turma nova passa a valer; os outros critérios continuam vindo da antiga.
    a = linha(lancar(o, dois, 1, ana, "25").corpo(), ana);
    assertThat(a.path("total").asInt()).isEqualTo(85);
    assertThat(p.get(prova(turma, 1)).corpo().path("alunos")).hasSize(1);
    assertThat(c.get("/api/alunos/" + ana).corpo().path("notas")).hasSize(1);
  }

  @Test
  void unidadesDeAntesDaEntradaSaoOpcionais() {
    dono.sql(
            """
            UPDATE vinculo_ciclo SET desde = 2 WHERE vinculo_id =
              (SELECT id FROM vinculo WHERE aluno_id = ?)
            """)
        .param(ana)
        .update();
    var g = p.get("/api/turmas/" + turma + "/notas").corpo().path("alunos").get(0);
    assertThat(g.path("provas").get(0).path("situacao").asString()).isEqualTo("DISPENSADA");
    assertThat(g.path("provas").get(1).path("situacao").asString()).isEqualTo("SEM_NOTAS");
    lancar(p, turma, 2, ana, "20", "20", "20", "10", "10");
    g = p.get("/api/turmas/" + turma + "/notas").corpo().path("alunos").get(0);
    assertThat(g.path("media").asInt()).isEqualTo(80);
    // Se alguém lançar, conta.
    lancar(p, turma, 1, ana, "10", "20", "20", "10", "10");
    g = p.get("/api/turmas/" + turma + "/notas").corpo().path("alunos").get(0);
    assertThat(g.path("media").asInt()).isEqualTo(75);
    assertThat(g.path("situacao").asString()).isEqualTo("EM_RECUPERACAO");
  }

  @Test
  void quemEntraDepoisComecaNaProvaAtual() {
    lancar(p, turma, 3, ana, "20");
    dono.sql("UPDATE vinculo SET fim = ?, saida = 'RETIRADA' WHERE aluno_id = ?")
        .params(HOJE, beto)
        .update();
    var r =
        como(Cargo.SECRETARIA)
            .pedir("POST", "/api/turmas/" + turma + "/alunos", Map.of("alunoId", beto));
    assertThat(r.status()).isEqualTo(200);
    assertThat(contar("vinculo_ciclo WHERE desde = 3")).isEqualTo(1);
  }

  @Test
  void cadaUmSoAlcancaOQueEDele() {
    lancar(p, turma, 1, ana, "20");
    Cliente outra = como("outra");
    String notas = "/api/turmas/" + turma + "/notas";
    String boletim = "/api/turmas/" + turma + "/boletins/" + ana;
    for (String rota :
        List.of(notas, notas + "/1", boletim, "/api/turmas/" + turma + "/fechamento"))
      assertThat(outra.get(rota).status()).as(rota).isEqualTo(404);
    var l = List.of(nota(null, "Prova oral", ana, null, "10"));
    assertThat(outra.pedir("PUT", notas + "/1", l).status()).isEqualTo(404);
    assertThat(outra.pedir("POST", boletim + "/observacoes", Map.of("texto", "x")).status())
        .isEqualTo(404);
    Cliente s = como(Cargo.SECRETARIA);
    assertThat(s.get(notas + "/1").corpo().path("podeLancar").asBoolean()).isFalse();
    assertThat(s.pedir("PUT", notas + "/1", l).status()).isEqualTo(403);
    assertThat(s.pedir("POST", boletim + "/observacoes", Map.of("texto", "x")).status())
        .isEqualTo(403);
    assertThat(p.get("/api/turmas/" + turma + "/boletins/999").status()).isEqualTo(404);
    assertThat(p.get("/api/turmas/abc/notas").status()).isEqualTo(404);
  }

  @Test
  void asObservacoesSaoDeQuemEscreveu() {
    String rota = "/api/turmas/" + turma + "/boletins/" + ana + "/observacoes";
    assertThat(codigo(p.pedir("POST", rota, Map.of("texto", "  ")))).isEqualTo("dados_invalidos");
    assertThat(p.pedir("POST", rota, Map.of("texto", " Muito bem ")).status()).isEqualTo(200);
    var l = c.pedir("POST", rota, Map.of("texto", "Atenção")).corpo().path("observacoes");
    assertThat(textos(l, "texto")).containsExactly("Muito bem", "Atenção");
    long daCoordenacao = l.get(1).path("id").asLong();
    assertThat(p.pedir("DELETE", rota + "/" + daCoordenacao, null).status()).isEqualTo(403);
    long deBeto = l.get(0).path("id").asLong();
    String outro = "/api/turmas/" + turma + "/boletins/" + beto + "/observacoes/" + deBeto;
    assertThat(p.pedir("DELETE", outro, null).status()).isEqualTo(404);
    assertThat(p.pedir("DELETE", rota + "/" + deBeto, null).status()).isEqualTo(200);
    assertThat(c.pedir("DELETE", rota + "/" + daCoordenacao, null).corpo().path("observacoes"))
        .isEmpty();
  }

  @Test
  void aDivisaoDosPontosFechaCem() {
    dono.sql(
            """
            INSERT INTO livro (id, nome, colecao, idioma_id, publico, disponivel)
              OVERRIDING SYSTEM VALUE VALUES (90, 'Livre', 'Teste', 1, 'GERAL', true);
            INSERT INTO esquema_avaliacao (id, livro_id, versao, situacao, unidades,
              unidades_por_prova, media_minima) OVERRIDING SYSTEM VALUE
              VALUES (90, 90, 1, 'ATIVO', 2, 1, 60);
            INSERT INTO criterio (esquema_id, ordem, nome, pontos, livre, tarefas) VALUES
              (90, 0, 'Prova', NULL, true, false), (90, 1, 'Thematic', 20, false, false),
              (90, 2, 'Libro', NULL, true, false)
            """)
        .update();
    livro(90, 1);
    var t = p.get(prova(turma, 1)).corpo();
    assertThat(t.path("divisao").path("pendente").asBoolean()).isTrue();
    assertThat(t.path("divisao").path("fixos").asInt()).isEqualTo(20);
    assertThat(codigo(lancar(p, turma, 1, ana, "20"))).isEqualTo("sem_divisao");
    assertThat(codigo(dividir("60", "10"))).isEqualTo("dados_invalidos");
    assertThat(dividir("80", "0").status()).isEqualTo(200);
    // O que ficou com zero sai da prova e não deixa nota faltando.
    var a = linha(lancar(p, turma, 1, ana, "80", "20").corpo(), ana);
    assertThat(a.path("completa").asBoolean()).isTrue();
    assertThat(codigo(dividir("70", "10"))).isEqualTo("divisao_com_notas");
    // A outra unidade ainda não foi dividida.
    assertThat(p.get(prova(turma, 2)).corpo().path("divisao").path("pendente").asBoolean())
        .isTrue();
    assertThat(p.get("/api/turmas/" + turma + "/boletins/" + ana).status()).isEqualTo(200);
    assertThat(
            como(Cargo.SECRETARIA).pedir("PUT", prova(turma, 1) + "/divisao", List.of()).status())
        .isEqualTo(403);
    // Os outros testes esperam só os livros da escola.
    dono.sql("UPDATE turma_ciclo SET livro_id = 4, esquema_id = 4").update();
    dono.sql("UPDATE percurso SET livro_id = 4").update();
  }

  private Resposta dividir(String prova, String libro) {
    return p.pedir(
        "PUT",
        prova(turma, 1) + "/divisao",
        List.of(
            Map.of("criterio", "Prova", "pontos", new BigDecimal(prova)),
            Map.of("criterio", "Libro", "pontos", new BigDecimal(libro))));
  }
}
