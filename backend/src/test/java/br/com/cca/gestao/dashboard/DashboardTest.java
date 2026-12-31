package br.com.cca.gestao.dashboard;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.avaliacoes.ComNotas;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import br.com.cca.gestao.compartilhado.valor.Datas;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

class DashboardTest extends ComNotas {
  private static JsonNode ler(Cliente quem, String rota) {
    var r = quem.get("/api/" + rota);
    assertThat(r.status()).as(rota + " " + r.corpo()).isEqualTo(200);
    return r.corpo();
  }

  private static JsonNode serie(Cliente quem, String id, String filtro) {
    return ler(quem, "painel/graficos?" + filtro).path("series").path(id);
  }

  private static List<String> campo(JsonNode l, String nome) {
    List<String> r = new ArrayList<>();
    l.forEach(x -> r.add(x.path(nome).isNull() ? null : x.path(nome).asString()));
    return r;
  }

  private void movimento(String ficha, long id, String tipo, LocalDate dia) {
    dono.sql("INSERT INTO movimento (ficha, ficha_id, tipo, por, em) VALUES (?, ?, ?, 'x', ?)")
        .params(ficha, id, tipo, dia.atTime(12, 0).atZone(Datas.ZONA).toOffsetDateTime())
        .update();
  }

  private void situacao(long aluno, String s) {
    dono.sql("UPDATE aluno SET situacao = ? WHERE id = ?").params(s, aluno).update();
  }

  private void evento(String titulo, LocalDate de, LocalDate ate, String inicio, String fim) {
    dono.sql(
            """
            INSERT INTO evento (tipo, titulo, descricao, inicio, fim, hora_inicio, hora_fim, geral,
              por, em)
            VALUES ('OUTRO', ?, '', ?, ?, ?, ?, true, 'x', now())
            """)
        .params(titulo, de, ate, inicio, fim)
        .update();
  }

  @Test
  void numerosDaEscolaEDoProfessor() {
    long dois = turma("Dois", outra, "00:00", "23:59");
    long caio = aluno("Caio", dois);
    dono.sql("UPDATE turma SET capacidade = 1 WHERE id = ?").param(dois).update();
    situacao(aluno("Duda", dois), "DESISTENTE");
    JsonNode x = ler(d, "painel");
    JsonNode n = x.path("numeros");
    assertThat(n.path("ativos").asInt()).isEqualTo(3);
    assertThat(n.path("desistentes").asInt()).isEqualTo(1);
    assertThat(n.path("inativos").asInt()).isZero();
    assertThat(n.path("turmas").asInt()).isEqualTo(2);
    assertThat(campo(x.path("lotacao"), "nome")).containsExactly("Dois");
    assertThat(x.path("lotacao").get(0).path("lotacao").asString()).isEqualTo("LOTADA");
    assertThat(x.path("preferencias").isNull()).isTrue();
    assertThat(x.path("diasEventos").asInt()).isEqualTo(30);

    JsonNode dela = ler(p, "painel");
    assertThat(dela.path("numeros").path("ativos").asInt()).isEqualTo(2);
    assertThat(campo(dela.path("turmas"), "nome")).containsExactly("Um");
    assertThat(dela.path("turmas").get(0).path("professor").asString()).isEqualTo("professor");
    assertThat(dela.path("lotacao")).isEmpty();
    assertThat(caio).isPositive();
  }

  /** Os nomes que {@code painel/modelos.ts} espera. */
  @Test
  void camposIguaisAosDasTelas() {
    presenca(turma, HOJE, ana, "PRESENTE");
    dono.sql("UPDATE turma SET capacidade = 2").update();
    JsonNode x = ler(d, "painel");
    assertThat(x.propertyNames())
        .containsExactlyInAnyOrder(
            "preferencias",
            "numeros",
            "lotacao",
            "aniversariantes",
            "atividades",
            "eventos",
            "diasEventos",
            "comunicados",
            "turmas");
    assertThat(x.path("numeros").propertyNames())
        .containsExactlyInAnyOrder(
            "ativos", "inativos", "desistentes", "turmas", "emRisco", "mesPassado");
    assertThat(x.path("lotacao").get(0).propertyNames())
        .containsExactlyInAnyOrder("id", "nome", "emoji", "alunos", "capacidade", "lotacao");
    assertThat(x.path("atividades").get(0).propertyNames())
        .containsExactlyInAnyOrder("tipo", "dados", "em", "por", "alvo", "rota");
    assertThat(x.path("turmas").get(0).propertyNames())
        .containsExactlyInAnyOrder("id", "nome", "idioma", "professorId", "professor");
    JsonNode g = ler(d, "painel/graficos");
    assertThat(g.propertyNames())
        .containsExactlyInAnyOrder("series", "intervalo", "limiteFrequencia", "mediaMinima");
    assertThat(g.path("series").propertyNames())
        .containsExactlyInAnyOrder(
            "idiomas",
            "turmas",
            "frequencia",
            "medias",
            "desempenho",
            "ocupacao",
            "aprovacao",
            "evolucao");
  }

  @Test
  void comparaComOFimDoMesPassado() {
    LocalDate fim = HOJE.withDayOfMonth(1).minusDays(1);
    dono.sql("UPDATE aluno SET entrada = ?").param(fim.minusDays(90)).update();
    dono.sql("UPDATE turma_ciclo SET inicio = ?").param(fim.minusDays(90)).update();
    // Saiu hoje: no mês passado ainda estava.
    situacao(ana, "INATIVO");
    movimento("ALUNO", ana, "INATIVACAO", HOJE);
    // Voltou no mês passado, depois de sair antes.
    movimento("ALUNO", beto, "DESISTENCIA", fim.minusDays(60));
    movimento("ALUNO", beto, "RETORNO", fim);
    dono.sql("UPDATE turma SET situacao = 'ENCERRADA' WHERE id = ?").param(turma).update();
    movimento("TURMA", turma, "ENCERRAMENTO", HOJE);
    JsonNode n = ler(d, "painel").path("numeros");
    assertThat(n.path("ativos").asInt()).isEqualTo(1);
    assertThat(n.path("turmas").asInt()).isZero();
    assertThat(n.path("mesPassado").path("ativos").asInt()).isEqualTo(2);
    assertThat(n.path("mesPassado").path("turmas").asInt()).isEqualTo(1);

    List<String> l = campo(serie(d, "evolucao", "periodo=365"), "valor");
    assertThat(l).hasSize(13);
    assertThat(l.getLast()).isEqualTo("1");
    assertThat(l.get(11)).isEqualTo("2");
    // Beto fora por quase dois meses.
    assertThat(l.get(10)).isEqualTo("1");
    // Antes de entrarem.
    assertThat(l.getFirst()).isEqualTo("0");
  }

  @Test
  void riscosIguaisAosDoRelatorio() {
    lancar(p, turma, 1, ana, RUINS);
    presenca(turma, HOJE, beto, "AUSENTE");
    JsonNode l = ler(p, "riscos");
    assertThat(campo(l, "nome")).containsExactly("Ana", "Beto");
    JsonNode a = l.get(0);
    assertThat(a.propertyNames())
        .containsExactlyInAnyOrder(
            "alunoId",
            "codigo",
            "nome",
            "turmaId",
            "turma",
            "idioma",
            "professor",
            "media",
            "frequencia",
            "motivos",
            "baixas",
            "pendentes");
    assertThat(a.path("motivos").get(0).asString()).isEqualTo("REPROVACAO");
    assertThat(campo(ler(d, "riscos?aluno=" + beto), "nome")).containsExactly("Beto");
    assertThat(ler(d, "riscos?turma=999")).isEmpty();
    assertThat(ler(d, "painel").path("numeros").path("emRisco").asInt()).isEqualTo(2);
    JsonNode r = d.pedir("POST", "/api/relatorios/riscos", Map.of()).corpo().path("linhas");
    assertThat(campo(r, "aluno")).isEqualTo(campo(l, "nome"));
    // Quem não é da turma não alcança, nem pelo número do aluno.
    dono.sql("UPDATE turma_ciclo SET professor_id = ?").param(outra).update();
    assertThat(ler(p, "riscos?aluno=" + ana)).isEmpty();
    assertThat(ler(p, "painel").path("numeros").path("emRisco").asInt()).isZero();
    assertThat(d.get("/api/riscos?aluno=x").status()).isEqualTo(400);
  }

  @Test
  void graficosComOsNumerosDasOutrasTelas() {
    dono.sql("UPDATE aluno SET entrada = ?").param(HOJE.minusDays(30)).update();
    dono.sql(
            "INSERT INTO percurso SELECT id, 0, 1, 4, 'EM_CURSO' FROM aluno ON CONFLICT DO NOTHING")
        .update();
    presenca(turma, HOJE.minusDays(1), ana, "PRESENTE");
    presenca(turma, HOJE.minusDays(1), beto, "AUSENTE");
    presenca(turma, HOJE, ana, "JUSTIFICADO");
    lancar(p, turma, 1, ana, BOAS);
    long vazia = turma("Dois", outra, "00:00", "23:59");
    JsonNode g = ler(d, "painel/graficos?periodo=30");
    assertThat(g.path("intervalo").asString()).isEqualTo("semana");
    assertThat(g.path("limiteFrequencia").asInt()).isEqualTo(70);
    assertThat(g.path("mediaMinima").asInt()).isEqualTo(60);
    JsonNode s = g.path("series");
    assertThat(s.path("idiomas").toString())
        .isEqualTo("[{\"nome\":\"Inglês\",\"valor\":2,\"chave\":\"Inglês\"}]");
    assertThat(campo(s.path("turmas"), "valor")).containsExactly("2", "0");
    assertThat(campo(s.path("turmas"), "chave")).containsExactly("" + turma, "" + vazia);
    assertThat(s.path("ocupacao").get(0).path("valor").asDouble()).isEqualTo(20);
    assertThat(s.path("medias")).hasSize(1);
    assertThat(s.path("medias").get(0).path("valor").asDouble()).isEqualTo(80);
    assertThat(s.path("medias").get(0).path("chave").asString()).isEqualTo("" + turma);
    // 20 de 25 é 80%; os de 10 em 15, 66,67%. O maior vem primeiro.
    assertThat(campo(s.path("desempenho"), "valor")).hasSize(5).startsWith("100").endsWith("66.67");
    double somaP = 0;
    int comAula = 0;
    for (JsonNode x : s.path("frequencia"))
      if (!x.path("valor").isNull()) {
        somaP += x.path("valor").asDouble();
        comAula++;
      }
    // As duas aulas na mesma semana, ou a falta justificada sozinha na seguinte, que não conta.
    assertThat(comAula).isEqualTo(1);
    assertThat(somaP).isEqualTo(50);
    assertThat(s.path("aprovacao")).isEmpty();
    assertThat(campo(s.path("evolucao"), "valor").getLast()).isEqualTo("2");
  }

  @Test
  void filtrosEAlcanceDosGraficos() {
    dono.sql(
            "INSERT INTO percurso SELECT id, 0, 1, 4, 'EM_CURSO' FROM aluno ON CONFLICT DO NOTHING")
        .update();
    long dois = turma("Dois", outra, "00:00", "23:59");
    aluno("Caio", dois);
    assertThat(campo(serie(d, "turmas", "professor=" + outra), "nome")).containsExactly("Dois");
    assertThat(campo(serie(d, "turmas", "turma=" + turma), "nome")).containsExactly("Um");
    assertThat(serie(d, "turmas", "idioma=Espanhol")).isEmpty();
    assertThat(campo(serie(d, "turmas", "idioma=Ingl%C3%AAs"), "nome")).hasSize(2);
    JsonNode idiomas = serie(d, "idiomas", "turma=" + dois);
    assertThat(idiomas.toString()).isEqualTo("[{\"nome\":\"Inglês\",\"valor\":1}]");
    // O professor não alcança a turma da outra, com ou sem filtro.
    assertThat(campo(serie(p, "turmas", ""), "nome")).containsExactly("Um");
    assertThat(serie(p, "turmas", "professor=" + outra)).isEmpty();
    assertThat(serie(p, "medias", "turma=" + dois)).isEmpty();
    assertThat(campo(serie(p, "evolucao", ""), "valor").getLast()).isEqualTo("2");
    assertThat(d.get("/api/painel/graficos?periodo=9").status()).isEqualTo(400);
    assertThat(d.get("/api/painel/graficos?turma=x").status()).isEqualTo(400);
  }

  @Test
  void aprovacaoSoContaLivroFechadoNoPeriodo() {
    terminarOLivro();
    assertThat(campo(serie(d, "aprovacao", ""), "nome")).containsExactly("APROVADO", "REPROVADO");
    assertThat(campo(serie(d, "aprovacao", ""), "valor")).containsExactly("1", "1");
    assertThat(serie(d, "aprovacao", "professor=" + outra)).isEmpty();
    dono.sql("UPDATE resultado SET em = now() - interval '40 days'").update();
    assertThat(serie(d, "aprovacao", "periodo=30")).isEmpty();
    assertThat(serie(d, "aprovacao", "periodo=90")).hasSize(2);
  }

  @Test
  void aniversariantesSemOAnoESoDeQuemOCargoVe() {
    dono.sql("UPDATE aluno SET nascimento = '1990-01-07'").update();
    dono.sql("UPDATE aluno SET nascimento = '1991-01-03' WHERE id = ?").param(beto).update();
    dono.sql(
            "UPDATE colaborador SET nascimento = '1980-01-05', setor = 'Recepção'"
                + " WHERE tipo <> 'PAINEL'")
        .update();
    situacao(aluno("Zeca", turma), "INATIVO");
    JsonNode l = ler(d, "aniversariantes?mes=1");
    assertThat(l.toString()).doesNotContain("1990", "1991", "1980");
    assertThat(l.get(0).path("nome").asString()).isEqualTo("Beto");
    assertThat(l.get(0).path("grupos").toString()).isEqualTo("[\"Um\"]");
    assertThat(campo(l, "nome")).doesNotContain("Zeca").endsWith("Ana");
    assertThat(campo(l, "tipo")).contains("alunos", "professores", "funcionarios");
    assertThat(campo(ler(como(Cargo.COORDENACAO), "aniversariantes?mes=1"), "tipo"))
        .contains("professores")
        .doesNotContain("funcionarios");
    assertThat(campo(ler(p, "aniversariantes?mes=1"), "tipo")).containsOnly("alunos");
    assertThat(ler(d, "aniversariantes?mes=2")).isEmpty();
    for (String mes : List.of("?mes=0", "?mes=13", "", "?mes=x"))
      assertThat(d.get("/api/aniversariantes" + mes).status()).as(mes).isEqualTo(400);
    dono.sql("UPDATE aluno SET nascimento = ? WHERE id = ?")
        .params(HOJE.minusYears(20), ana)
        .update();
    JsonNode hoje = ler(d, "painel").path("aniversariantes");
    assertThat(hoje.valueStream().filter(x -> x.path("hoje").asBoolean()))
        .extracting(x -> x.path("nome").asString())
        .containsExactly("Ana");
  }

  @Test
  void ultimasAtividades() {
    for (int i = 0; i < 9; i++) movimento("ALUNO", ana, "ALTERACAO", HOJE.minusDays(20));
    movimento("TURMA", turma, "HORARIO", HOJE.minusDays(2));
    movimento("USUARIO", 1, "ACESSO_SENHA", HOJE.minusDays(1));
    presenca(turma, HOJE, ana, "PRESENTE");
    JsonNode l = ler(d, "painel").path("atividades");
    assertThat(campo(l, "tipo")).hasSize(8).startsWith("AULA", "HORARIO", "ALTERACAO");
    assertThat(l.get(0).path("rota").toString())
        .isEqualTo("[\"/frequencia\"," + turma + ",\"" + HOJE + "\"]");
    assertThat(l.get(0).path("dados").path("data").asString()).isEqualTo(HOJE.toString());
    assertThat(l.get(2).path("alvo").asString()).isEqualTo("Ana");
    assertThat(l.get(2).path("rota").toString()).isEqualTo("[\"/alunos\"," + ana + "]");
    // O histórico dos alunos é só de quem vê a escola toda.
    assertThat(campo(ler(p, "painel").path("atividades"), "tipo"))
        .containsExactly("AULA", "HORARIO");
  }

  @Test
  void eventosEComunicados() {
    evento("Acabou", HOJE, HOJE, "00:00", "00:00");
    evento("Dia inteiro", HOJE, HOJE, "", "");
    evento("Começou ontem", HOJE.minusDays(1), HOJE.plusDays(1), "", "");
    evento("Longe", HOJE.plusDays(31), HOJE.plusDays(31), "", "");
    List<String> l = campo(ler(d, "painel").path("eventos"), "titulo");
    assertThat(l).contains("Dia inteiro", "Começou ontem").doesNotContain("Acabou", "Longe");
    for (int i = 0; i < 6; i++) evento("E" + i, HOJE.plusDays(1), HOJE.plusDays(1), "", "");
    assertThat(ler(d, "painel").path("eventos")).hasSize(5);
    for (int i = 0; i < 6; i++)
      assertThat(
              d.pedir(
                      "POST",
                      "/api/comunicados",
                      Map.of(
                          "titulo",
                          "C" + i,
                          "conteudo",
                          "x",
                          "publicacao",
                          HOJE.plusDays(i == 5 ? 1 : 0).toString(),
                          "prioridade",
                          "NORMAL"))
                  .status())
          .isLessThan(300);
    assertThat(campo(ler(d, "painel").path("comunicados"), "titulo"))
        .hasSize(4)
        .doesNotContain("C5");
  }

  @Test
  void escolhasDeCadaPessoa() {
    var meu =
        Map.of(
            "itens", List.of(Map.of("id", "ativos", "tamanho", "P")), "atalhos", List.of("alunos"));
    String rota = "/api/painel/preferencias";
    assertThat(d.pedir("PUT", rota, meu).status()).isEqualTo(200);
    assertThat(d.pedir("PUT", rota, meu).status()).isEqualTo(200);
    JsonNode salvo = ler(d, "painel").path("preferencias");
    assertThat(salvo).isEqualTo(Cliente.JSON.valueToTree(meu));
    assertThat(ler(p, "painel").path("preferencias").isNull()).isTrue();
    assertThat(d.pedir("DELETE", rota, null).status()).isEqualTo(204);
    assertThat(ler(d, "painel").path("preferencias").isNull()).isTrue();

    Object item = Map.of("id", "ativos", "tamanho", "P");
    for (Object ruim :
        List.of(
            Map.of("itens", List.of(item, item), "atalhos", List.of()),
            Map.of("itens", List.of(Map.of("id", "a", "tamanho", "X")), "atalhos", List.of()),
            Map.of("itens", List.of(Map.of("id", "a")), "atalhos", List.of()),
            Map.of("itens", List.of(), "atalhos", List.of("a b")),
            Map.of("itens", List.of(), "atalhos", List.of("a", "a")),
            Map.of("itens", List.of(), "atalhos", java.util.Collections.nCopies(41, "a")),
            Map.of("itens", java.util.Collections.singletonList(null), "atalhos", List.of()),
            Map.of("atalhos", List.of())))
      assertThat(d.pedir("PUT", rota, ruim).status()).as("" + ruim).isEqualTo(400);
  }

  @Test
  void semPermissaoAParteVemVazia() {
    presenca(turma, HOJE, ana, "PRESENTE");
    lancar(p, turma, 1, ana, RUINS);
    String antes =
        dono.sql("SELECT permissoes::text FROM perfil WHERE cargo = 'COORDENACAO'")
            .query(String.class)
            .single();
    dono.sql("UPDATE perfil SET permissoes = '{}' WHERE cargo = 'COORDENACAO'").update();
    try {
      Cliente c = como(Cargo.COORDENACAO);
      JsonNode x = ler(c, "painel");
      for (String parte :
          List.of("lotacao", "aniversariantes", "atividades", "eventos", "comunicados", "turmas"))
        assertThat(x.path(parte)).as(parte).isEmpty();
      assertThat(x.path("numeros").valueStream().filter(JsonNode::isNumber))
          .allMatch(n -> n.asInt() == 0);
      JsonNode g = ler(c, "painel/graficos");
      g.path("series")
          .propertyStream()
          .forEach(s ->
              s.getValue()
                  .forEach(v -> assertThat(v.path("valor").asInt()).as(s.getKey()).isZero()));
      assertThat(c.get("/api/riscos").status()).isEqualTo(403);
      assertThat(c.pedir("POST", "/api/busca", Map.of("termo", "an")).corpo()).isEmpty();
      dono.sql("UPDATE perfil SET permissoes = '{avaliacoes:ver}' WHERE cargo = 'COORDENACAO'")
          .update();
      assertThat(como(Cargo.COORDENACAO).get("/api/riscos").status()).isEqualTo(403);
    } finally {
      dono.sql("UPDATE perfil SET permissoes = ?::text[] WHERE cargo = 'COORDENACAO'")
          .param(antes)
          .update();
    }
    // A conta da TV não tem dashboard nem busca.
    Cliente tv = como(Cargo.PAINEL);
    assertThat(tv.get("/api/painel").status()).isEqualTo(403);
    assertThat(tv.pedir("POST", "/api/busca", Map.of("termo", "an")).status()).isEqualTo(403);
  }
}
