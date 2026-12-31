package br.com.cca.gestao.calendario;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.apoio.Cliente.Resposta;
import br.com.cca.gestao.apoio.ComTurma;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class CalendarioTest extends ComTurma {
  private long minha;
  private long alheia;
  private Cliente p;
  private Cliente c;

  @BeforeEach
  void preparar() {
    minha = turma("Um", ids.get(Cargo.PROFESSOR), "00:00", "23:59");
    alheia = turma("Dois", pessoa(Cargo.PROFESSOR, "outra"), "00:00", "23:59");
    // Aula também no domingo, para o teste valer em qualquer dia.
    dono.sql(
            "UPDATE turma SET horarios = horarios || "
                + "'[{\"dia\":7,\"inicio\":\"00:00\",\"fim\":\"23:59\"}]'::jsonb")
        .update();
    aluno("Ana", minha);
    aluno("Bia", alheia);
    p = como(Cargo.PROFESSOR);
    c = como(Cargo.COORDENACAO);
  }

  private static Map<String, Object> evento(Object... campos) {
    Map<String, Object> e = new HashMap<>();
    e.put("tipo", "OUTRO");
    e.put("titulo", " Festa ");
    e.put("descricao", "");
    e.put("inicio", HOJE.toString());
    e.put("fim", HOJE.toString());
    e.put("horaInicio", "");
    e.put("horaFim", "");
    e.put("turmaIds", List.of());
    e.put("anexoIds", List.of());
    for (int i = 0; i < campos.length; i += 2) e.put((String) campos[i], campos[i + 1]);
    return e;
  }

  private Resposta criar(Object... campos) {
    return c.pedir("POST", "/api/eventos", evento(campos));
  }

  private static String periodo(LocalDate de, LocalDate ate) {
    return "/api/calendario?de=" + de + "&ate=" + ate;
  }

  private static List<String> titulos(Resposta r) {
    return r.corpo().valueStream().map(e -> e.path("titulo").asString()).toList();
  }

  @Test
  void criaMudaEExcluiSemApagarDoBanco() {
    var e = criar().corpo();
    String rota = "/api/eventos/" + e.path("id").asLong();
    assertThat(e.path("titulo").asString()).isEqualTo("Festa");
    assertThat(e.path("geral").asBoolean()).isTrue();
    assertThat(e.path("por").asString()).isEqualTo("coordenacao");
    assertThat(p.get(rota).corpo()).isEqualTo(e);
    var m = c.pedir("PUT", rota, evento("titulo", "Feira", "turmaIds", List.of(minha))).corpo();
    assertThat(m.path("geral").asBoolean()).isFalse();
    assertThat(m.path("turmas").get(0).path("nome").asString()).isEqualTo("Um");
    assertThat(c.pedir("DELETE", rota, null).status()).isEqualTo(200);
    assertThat(c.get(rota).status()).isEqualTo(404);
    assertThat(titulos(c.get(periodo(HOJE, HOJE)))).doesNotContain("Feira");
    assertThat(contar("evento")).isEqualTo(1);
    var acoes =
        dono.sql("SELECT acao FROM auditoria WHERE modulo = 'calendario' ORDER BY id")
            .query(String.class)
            .list();
    assertThat(acoes).startsWith("CRIOU").endsWith("EXCLUIU").containsOnlyOnce("EXCLUIU");
  }

  @Test
  void recusaEventoErrado() {
    String amanha = HOJE.plusDays(1).toString();
    for (Object[] ruim :
        new Object[][] {
          {"titulo", "  "},
          {"tipo", "FERIAS"},
          {"tipo", "INICIO_ANO"},
          {"inicio", amanha},
          {"fim", HOJE.plusDays(400).toString()},
          {"inicio", "2026-02-30"},
          {"horaInicio", "10:00"},
          {"horaInicio", "10:00", "horaFim", "09:00"},
          {"horaInicio", "25:00", "horaFim", "26:00"},
          {"tipo", "FERIADO", "horaInicio", "09:00", "horaFim", "10:00"},
          {"turmaIds", List.of(9999)},
          {"anexoIds", List.of(1)},
        }) assertThat(criar(ruim).status()).as(List.of(ruim).toString()).isEqualTo(400);
    // Termina no dia seguinte, mais cedo do que começou.
    assertThat(criar("fim", amanha, "horaInicio", "20:00", "horaFim", "08:00").status())
        .isEqualTo(200);
    assertThat(c.get(periodo(HOJE, HOJE.plusDays(400))).status()).isEqualTo(400);
    assertThat(c.get("/api/calendario").status()).isEqualTo(400);
  }

  @Test
  void turmaEncerradaSoFicaNoEventoQueJaATinha() {
    long id = criar("turmaIds", List.of(alheia)).corpo().path("id").asLong();
    dono.sql("UPDATE turma SET situacao = 'ENCERRADA' WHERE id = ?").param(alheia).update();
    assertThat(criar("turmaIds", List.of(alheia)).status()).isEqualTo(400);
    var r = c.pedir("PUT", "/api/eventos/" + id, evento("turmaIds", List.of(alheia, minha)));
    assertThat(r.status()).isEqualTo(200);
  }

  @Test
  void professorVeOsGeraisEOsDasPropriasTurmas() {
    criar("titulo", "Geral");
    criar("titulo", "Das duas", "turmaIds", List.of(minha, alheia));
    long id = criar("titulo", "Alheio", "turmaIds", List.of(alheia)).corpo().path("id").asLong();
    var dele = p.get(periodo(HOJE, HOJE));
    assertThat(titulos(dele)).contains("Geral", "Das duas").doesNotContain("Alheio");
    assertThat(
            dele.corpo()
                .valueStream()
                .filter(e -> e.path("titulo").asString().equals("Das duas"))
                .findFirst()
                .orElseThrow()
                .path("turmas"))
        .hasSize(1);
    assertThat(p.get("/api/eventos/" + id).status()).isEqualTo(404);
    assertThat(p.pedir("POST", "/api/eventos", evento()).status()).isEqualTo(403);
    assertThat(p.pedir("DELETE", "/api/eventos/" + id, null).status()).isEqualTo(403);
  }

  @Test
  void inicioEFimDoAnoVemDoCadastroDeAnos() {
    LocalDate fim = LocalDate.of(HOJE.getYear(), 12, 31);
    var l = c.get(periodo(fim, fim.plusDays(1))).corpo();
    assertThat(l.valueStream().map(e -> e.path("tipo").asString()).toList())
        .containsExactly("FIM_ANO", "INICIO_ANO");
    assertThat(l.get(0).path("id").isNull()).isTrue();
  }

  @Test
  void feriadoTiraAAulaEORecessoDeUmaTurmaNaoTiraADasOutras() {
    String minhas = "/api/aulas/minhas";
    Cliente outra = como("outra");
    assertThat(p.get(minhas).corpo().path("semRegistro")).hasSize(7);
    assertThat(p.get(minhas).corpo().path("proxima").path("data").asString())
        .isEqualTo(HOJE.toString());
    criar("tipo", "RECESSO", "inicio", HOJE.minusDays(2).toString(), "turmaIds", List.of(minha));
    assertThat(p.get(minhas).corpo().path("semRegistro")).hasSize(5);
    assertThat(p.get(minhas).corpo().path("proxima").path("data").asString())
        .isEqualTo(HOJE.plusDays(1).toString());
    assertThat(outra.get(minhas).corpo().path("semRegistro")).hasSize(7);
    long geral =
        criar("tipo", "FERIADO", "inicio", HOJE.minusDays(9).toString())
            .corpo()
            .path("id")
            .asLong();
    assertThat(outra.get(minhas).corpo().path("semRegistro")).isEmpty();
    c.pedir("DELETE", "/api/eventos/" + geral, null);
    assertThat(outra.get(minhas).corpo().path("semRegistro")).hasSize(7);
  }
}
